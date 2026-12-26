import { Waitlist, Appointment, Doctor, Patient, Cabinet, Schedule, Absence } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getAvailableSlots } from './availability.service.js';
import {
  tunisToUtc, tunisDateString, tunisTimeString, addDays, weekdayOf, daysBetween,
} from '../utils/timezone.js';

export const OFFER_MINUTES = 30;
const MAX_DAYS_AHEAD = 31;

// ---------- Offres ----------

// Offre le créneau au premier patient EN_ATTENTE du jour (ordre d'inscription)
async function offerSlotToNext(medecin, jour, debut, now = new Date()) {
  if (!debut || debut <= now) return null;
  if (await Appointment.exists({ medecin, actif: true, debut })) return null; // déjà repris
  if (await Waitlist.exists({ medecin, statut: 'NOTIFIE', creneauPropose: debut, expireLe: { $gt: now } })) {
    return null; // déjà offert à quelqu'un
  }
  return Waitlist.findOneAndUpdate(
    { medecin, jour, actif: true, statut: 'EN_ATTENTE' },
    {
      $set: {
        statut: 'NOTIFIE',
        creneauPropose: debut,
        notifieLe: now,
        expireLe: new Date(now.getTime() + OFFER_MINUTES * 60000),
      },
    },
    { sort: { rang: 1, createdAt: 1 }, returnDocument: 'after' }
  );
}

// Appelée quand un rendez-vous est annulé ou déplacé
export async function offerFreedSlot(medecinId, debut) {
  const jour = tunisToUtc(tunisDateString(debut));
  return offerSlotToNext(medecinId, jour, debut);
}

// Expire les offres échues et les passe au patient suivant
export async function expireOffers() {
  const now = new Date();
  const due = await Waitlist.find({ statut: 'NOTIFIE', expireLe: { $lte: now } });
  for (const entry of due) {
    const done = await Waitlist.findOneAndUpdate(
      { _id: entry._id, statut: 'NOTIFIE' },
      { $set: { statut: 'EXPIRE', actif: false } }
    );
    if (done) await offerSlotToNext(entry.medecin, entry.jour, entry.creneauPropose, now);
  }
  return due.length;
}

// ---------- Inscription ----------

async function resolvePatient(user, patientId) {
  if (user.role === 'PATIENT') {
    const filter = patientId ? { _id: patientId, titulaire: user.id } : { user: user.id };
    const patient = await Patient.findOne(filter);
    if (!patient) throw new AppError(404, 'Patient introuvable');
    return patient;
  }
  if (!patientId) throw new AppError(400, 'Le champ patient est requis');
  const patient = await Patient.findById(patientId);
  if (!patient) throw new AppError(404, 'Patient introuvable');
  return patient;
}

export async function join(user, { medecin, jour, patient: patientId }) {
  const doctor = await Doctor.findOne({ _id: medecin, valide: true }).select('cabinet').lean();
  if (!doctor) throw new AppError(404, 'Médecin introuvable');

  if (user.role === 'SECRETAIRE' && !(await Cabinet.exists({ _id: doctor.cabinet, secretaires: user.id }))) {
    throw new AppError(403, "Ce médecin n'appartient pas à votre cabinet");
  }
  const patient = await resolvePatient(user, patientId);

  const today = tunisDateString(new Date());
  if (jour < today) throw new AppError(400, 'Ce jour est déjà passé');
  if (daysBetween(today, jour) > MAX_DAYS_AHEAD) {
    throw new AppError(400, `Inscription possible ${MAX_DAYS_AHEAD} jours à l'avance au maximum`);
  }

  const dayStart = tunisToUtc(jour);
  const dayEnd = tunisToUtc(addDays(jour, 1));
  if (!(await Schedule.exists({ medecin, jourSemaine: weekdayOf(jour) }))) {
    throw new AppError(409, 'Le médecin ne consulte pas ce jour-là');
  }
  if (await Absence.exists({ medecin, debut: { $lt: dayEnd }, fin: { $gt: dayStart } })) {
    throw new AppError(409, 'Le médecin est absent ce jour-là');
  }

  // La liste d'attente est réservée aux jours complets
  const { total } = await getAvailableSlots(medecin, { from: jour, to: jour });
  if (total > 0) {
    throw new AppError(409, 'Des créneaux sont encore disponibles ce jour-là : réservez directement');
  }

  const last = await Waitlist.findOne({ medecin, jour: dayStart }).sort({ rang: -1 }).select('rang').lean();
  try {
    const entry = await Waitlist.create({
      medecin, patient: patient._id, jour: dayStart, rang: (last?.rang ?? 0) + 1,
    });
    return {
      id: entry._id, medecin: String(medecin), jour, rang: entry.rang, statut: entry.statut,
      patient: { id: patient._id, nom: patient.nom },
    };
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(409, 'Ce patient est déjà sur la liste d\'attente de ce jour');
    }
    throw err;
  }
}

export async function leave(user, id) {
  const entry = await Waitlist.findById(id);
  const patient = entry && (await Patient.findById(entry.patient).select('titulaire').lean());
  if (!entry || String(patient?.titulaire) !== user.id) throw new AppError(404, 'Inscription introuvable');
  if (!entry.actif) throw new AppError(409, 'Cette inscription est déjà terminée');

  const hadLiveOffer = entry.statut === 'NOTIFIE' && entry.expireLe > new Date();
  await Waitlist.updateOne({ _id: entry._id }, { $set: { statut: 'ANNULE', actif: false } });
  // Si le patient renonce à une offre en cours, on la propose au suivant
  if (hadLiveOffer) await offerSlotToNext(entry.medecin, entry.jour, entry.creneauPropose);
}

export async function listMine(user) {
  await expireOffers();

  const patients = await Patient.find({ titulaire: user.id }).select('_id nom').lean();
  const entries = await Waitlist.find({ patient: { $in: patients.map((p) => p._id) }, actif: true })
    .sort({ jour: 1, rang: 1 })
    .populate({ path: 'medecin', select: 'user', populate: { path: 'user', select: 'nom' } })
    .lean();

  const names = new Map(patients.map((p) => [String(p._id), p.nom]));
  return entries.map((e) => ({
    id: e._id,
    jour: tunisDateString(e.jour),
    rang: e.rang,
    statut: e.statut,
    patient: { id: e.patient, nom: names.get(String(e.patient)) },
    medecin: { id: e.medecin._id, nom: e.medecin.user?.nom },
    offre: e.statut === 'NOTIFIE'
      ? { debut: e.creneauPropose, heure: tunisTimeString(e.creneauPropose), expireLe: e.expireLe }
      : undefined,
  }));
}