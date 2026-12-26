import { Doctor, Appointment, Schedule, Absence, User, Specialite, Cabinet } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getAvailableSlots } from './availability.service.js';
import { computeSlots } from './slotCalculator.js';
import { TIMEZONE, tunisToUtc, tunisDateString, addDays, weekdayOf, daysBetween } from '../utils/timezone.js';

const FR = { locale: 'fr', strength: 1 }; // insensible à la casse et aux accents
const MAX_RANGE_DAYS = 366;

const round1 = (x) => Math.round(x * 10) / 10;
const pct = (num, den) => (den > 0 ? round1((num / den) * 100) : null);
const mondayOf = (day) => addDays(day, -((weekdayOf(day) + 6) % 7));

// Lundi 00:00 (heure de Tunis) de la semaine d'un rendez-vous : calculé par MongoDB
const weekStart = {
  $dateTrunc: { date: '$debut', unit: 'week', startOfWeek: 'monday', timezone: TIMEZONE },
};
const countIf = (statut) => ({ $sum: { $cond: [{ $eq: ['$statut', statut] }, 1, 0] } });

// $lookup + $unwind d'une référence (clé étrangère -> document)
const lookupOne = (model, localField, as) => [
  { $lookup: { from: model.collection.name, localField, foreignField: '_id', as } },
  { $unwind: `$${as}` },
];

function checkRange(from, to) {
  if (to < from) throw new AppError(400, 'La date de fin doit être après la date de début');
  if (daysBetween(from, to) > MAX_RANGE_DAYS) {
    throw new AppError(400, `La période ne peut pas dépasser ${MAX_RANGE_DAYS} jours`);
  }
}

// ---------- Administrateur ----------

// Nombre de rendez-vous (non annulés) par spécialité et par ville
function appointmentsBySpecialtyAndCity(rangeStart, rangeEnd, ville) {
  return Appointment.aggregate([
    { $match: { actif: true, debut: { $gte: rangeStart, $lt: rangeEnd } } },
    ...lookupOne(Doctor, 'medecin', 'doc'),
    ...lookupOne(Specialite, 'doc.specialite', 'spec'),
    ...lookupOne(Cabinet, 'doc.cabinet', 'cab'),
    ...(ville ? [{ $match: { 'cab.ville': ville } }] : []),
    { $group: { _id: { specialite: '$spec.nom', ville: '$cab.ville' }, total: { $sum: 1 } } },
    { $project: { _id: 0, specialite: '$_id.specialite', ville: '$_id.ville', total: 1 } },
    { $sort: { total: -1, specialite: 1, ville: 1 } },
  ]).collation(FR);
}

// Médecins validés et actifs, avec leur spécialité et leur ville
function activeDoctors(ville) {
  return Doctor.aggregate([
    { $match: { valide: true } },
    ...lookupOne(User, 'user', 'u'),
    { $match: { 'u.actif': true } },
    ...lookupOne(Specialite, 'specialite', 'spec'),
    ...lookupOne(Cabinet, 'cabinet', 'cab'),
    ...(ville ? [{ $match: { 'cab.ville': ville } }] : []),
    { $project: { _id: 1, specialite: '$spec.nom', ville: '$cab.ville' } },
  ]).collation(FR);
}

// Premier créneau libre d'un médecin dans les 62 prochains jours (service de créneaux)
async function firstFreeSlot(doctorId, today) {
  const windows = [
    [today, addDays(today, 30)],
    [addDays(today, 31), addDays(today, 61)],
  ];
  try {
    for (const [from, to] of windows) {
      const { slots } = await getAvailableSlots(doctorId, { from, to });
      if (slots.length) return slots[0];
    }
  } catch {
    return null;
  }
  return null;
}

async function waitingTimeBySpecialty(today, ville, now) {
  const doctors = await activeDoctors(ville);
  for (let i = 0; i < doctors.length; i += 5) {
    await Promise.all(
      doctors.slice(i, i + 5).map(async (d) => {
        d.premier = await firstFreeSlot(d._id, today);
      })
    );
  }

  const groups = new Map();
  for (const d of doctors) {
    const g = groups.get(d.specialite) ?? { specialite: d.specialite, medecins: 0, delais: [], sansCreneau: 0 };
    g.medecins += 1;
    if (d.premier) g.delais.push((d.premier.debut.getTime() - now.getTime()) / 86400000);
    else g.sansCreneau += 1;
    groups.set(d.specialite, g);
  }

  return [...groups.values()]
    .map((g) => ({
      specialite: g.specialite,
      medecins: g.medecins,
      delaiMoyenJours: g.delais.length ? round1(g.delais.reduce((a, b) => a + b, 0) / g.delais.length) : null,
      delaiMaxJours: g.delais.length ? round1(Math.max(...g.delais)) : null,
      sansCreneau: g.sansCreneau,
    }))
    .sort((a, b) => (b.delaiMoyenJours ?? Infinity) - (a.delaiMoyenJours ?? Infinity));
}

export async function adminDashboard({ from, to, ville }) {
  const today = tunisDateString(new Date());
  const start = from ?? addDays(today, -30);
  const end = to ?? addDays(today, 30);
  checkRange(start, end);

  const [parSpecialiteEtVille, delaiAttente] = await Promise.all([
    appointmentsBySpecialtyAndCity(tunisToUtc(start), tunisToUtc(addDays(end, 1)), ville),
    waitingTimeBySpecialty(today, ville, new Date()),
  ]);

  return {
    periode: { from: start, to: end },
    ville: ville ?? null,
    rendezVousParSpecialiteEtVille: parSpecialiteEtVille,
    delaiAttenteParSpecialite: delaiAttente,
  };
}

// ---------- Médecin ----------

export async function doctorDashboard(userId, { from, to }) {
  const doctor = await Doctor.findOne({ user: userId }).select('_id').lean();
  if (!doctor) throw new AppError(404, 'Profil médecin introuvable');

  const today = tunisDateString(new Date());
  const firstWeek = mondayOf(from ?? addDays(today, -21));
  const lastWeek = mondayOf(to ?? addDays(today, 27));
  checkRange(firstWeek, addDays(lastWeek, 6));
  const rangeStart = tunisToUtc(firstWeek);
  const rangeEnd = tunisToUtc(addDays(lastWeek, 7));

  const [booked, attendance, schedules, absences] = await Promise.all([
    // rendez-vous actifs par semaine
    Appointment.aggregate([
      { $match: { medecin: doctor._id, actif: true, debut: { $gte: rangeStart, $lt: rangeEnd } } },
      { $group: { _id: weekStart, reserves: { $sum: 1 } } },
    ]),
    // venus / absents, par semaine et au global
    Appointment.aggregate([
      {
        $match: {
          medecin: doctor._id,
          statut: { $in: ['HONORE', 'ABSENT'] },
          debut: { $gte: rangeStart, $lt: rangeEnd },
        },
      },
      {
        $facet: {
          parSemaine: [
            { $group: { _id: weekStart, honores: countIf('HONORE'), absents: countIf('ABSENT') } },
            { $sort: { _id: 1 } },
          ],
          global: [{ $group: { _id: null, honores: countIf('HONORE'), absents: countIf('ABSENT') } }],
        },
      },
    ]),
    Schedule.find({ medecin: doctor._id }).lean(),
    Absence.find({ medecin: doctor._id, debut: { $lt: rangeEnd }, fin: { $gt: rangeStart } }).lean(),
  ]);

  const bookedByWeek = new Map(booked.map((r) => [tunisDateString(r._id), r.reserves]));
  const attendanceByWeek = new Map((attendance[0]?.parSemaine ?? []).map((r) => [tunisDateString(r._id), r]));
  const glob = attendance[0]?.global?.[0] ?? { honores: 0, absents: 0 };

  const semaines = [];
  for (let w = firstWeek; w <= lastWeek; w = addDays(w, 7)) {
    // capacité de la semaine : créneaux de l'agenda type moins les absences (sans les rendez-vous)
    const capacite = computeSlots({
      schedules, absences, appointments: [], from: w, to: addDays(w, 6), now: new Date(0),
    }).length;
    const reserves = bookedByWeek.get(w) ?? 0;
    const att = attendanceByWeek.get(w) ?? { honores: 0, absents: 0 };
    semaines.push({
      semaine: w,
      reserves,
      capacite,
      tauxRemplissage: pct(reserves, capacite),
      honores: att.honores,
      absents: att.absents,
      tauxAbsenteisme: pct(att.absents, att.honores + att.absents),
    });
  }

  const totalReserves = semaines.reduce((s, x) => s + x.reserves, 0);
  const totalCapacite = semaines.reduce((s, x) => s + x.capacite, 0);

  return {
    medecin: String(doctor._id),
    periode: { from: firstWeek, to: addDays(lastWeek, 6) },
    semaines,
    global: {
      reserves: totalReserves,
      capacite: totalCapacite,
      tauxRemplissage: pct(totalReserves, totalCapacite),
      honores: glob.honores,
      absents: glob.absents,
      tauxAbsenteisme: pct(glob.absents, glob.honores + glob.absents),
    },
  };
}
