import { Appointment, Doctor, Patient, Cabinet, Waitlist } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getAvailableSlots } from './availability.service.js';
import { offerFreedSlot, expireOffers } from './waitlist.service.js';
import { tunisDateString } from '../utils/timezone.js';
import { bookingBlockedUntil, MAX_UPCOMING_PER_DOCTOR } from './bookingRules.js';
import { transitionError, patientCanModify, CANCEL_DEADLINE_HOURS } from './appointmentRules.js';

const toDto = (a, patient) => ({
  id: a._id,
  medecin: String(a.medecin),
  patient: patient && { id: patient._id, nom: patient.nom },
  debut: a.debut,
  fin: a.fin,
  motif: a.motif,
  statut: a.statut,
});

// ---------- Utilitaires ----------

async function resolvePatient(user, patientId) {
  if (user.role === 'PATIENT') {
    // soi-même, ou un proche dont on est le titulaire
    const filter = patientId ? { _id: patientId, titulaire: user.id } : { user: user.id };
    const patient = await Patient.findOne(filter);
    if (!patient) throw new AppError(404, 'Patient introuvable');
    return patient;
  }
  // SECRETAIRE : doit indiquer le patient qui appelle
  if (!patientId) throw new AppError(400, 'Le champ patient est requis');
  const patient = await Patient.findById(patientId);
  if (!patient) throw new AppError(404, 'Patient introuvable');
  return patient;
}

// Charge un rendez-vous seulement si l'utilisateur y a droit (sinon 404, sans révéler son existence)
async function loadAccessible(user, appointmentId) {
  const apt = await Appointment.findById(appointmentId);
  if (!apt) throw new AppError(404, 'Rendez-vous introuvable');

  const [patient, doctor] = await Promise.all([
    Patient.findById(apt.patient),
    Doctor.findById(apt.medecin).select('user cabinet').lean(),
  ]);

  let allowed = false;
  if (user.role === 'PATIENT') allowed = String(patient?.titulaire) === user.id;
  else if (user.role === 'MEDECIN') allowed = String(doctor?.user) === user.id;
  else if (user.role === 'SECRETAIRE') {
    allowed = Boolean(doctor && (await Cabinet.exists({ _id: doctor.cabinet, secretaires: user.id })));
  }
  if (!allowed) throw new AppError(404, 'Rendez-vous introuvable');
  return { apt, patient };
}

// Changement de statut atomique : échoue si quelqu'un a modifié le rendez-vous entre-temps
async function applyStatus(apt, to, userId) {
  const updated = await Appointment.findOneAndUpdate(
    { _id: apt._id, statut: apt.statut },
    {
      $set: { statut: to, actif: !to.startsWith('ANNULE') },
      $push: { historique: { statut: to, date: new Date(), par: userId } },
    },
    { returnDocument: 'after' }
  );
  if (!updated) throw new AppError(409, "Ce rendez-vous vient d'être modifié, veuillez actualiser");
  return updated;
}

// Un créneau vient de se libérer : on le propose au premier de la liste d'attente
async function notifyWaitlist(apt) {
  try {
    await offerFreedSlot(apt.medecin, apt.debut);
  } catch (err) {
    console.error("Liste d'attente :", err.message);
  }
}

// ---------- Réservation ----------

async function createBooking({
  user, doctorId, patient, debut, motif, excludeId = null, checkBlock = true, ignoreOffers = false,
}) {
  const now = new Date();
  const notThis = excludeId ? { _id: { $ne: excludeId } } : {};

  // Blocage après 3 absences (réservation en ligne uniquement)
  if (checkBlock && user.role === 'PATIENT') {
    const until = bookingBlockedUntil(patient.absences, now);
    if (until) {
      throw new AppError(
        403,
        `Réservation en ligne suspendue jusqu'au ${until.toISOString().slice(0, 10)} (3 absences en 6 mois). Contactez le cabinet.`
      );
    }
  }

  // Maximum 2 rendez-vous à venir chez le même médecin
  const upcoming = await Appointment.countDocuments({
    medecin: doctorId, patient: patient._id, actif: true, debut: { $gt: now }, ...notThis,
  });
  if (upcoming >= MAX_UPCOMING_PER_DOCTOR) {
    throw new AppError(409, `Limite atteinte : ${MAX_UPCOMING_PER_DOCTOR} rendez-vous à venir maximum chez le même médecin`);
  }

  // Le créneau doit être réellement libre (agenda − absences − rendez-vous − offres en cours)
  const day = tunisDateString(debut);
  const { slots } = await getAvailableSlots(doctorId, { from: day, to: day }, { ignoreOffers });
  const slot = slots.find((s) => s.debut.getTime() === debut.getTime());
  if (!slot) throw new AppError(409, "Ce créneau n'est pas disponible");

  // Pas deux rendez-vous en même temps pour le même patient
  if (await Appointment.exists({
    patient: patient._id, actif: true, debut: { $lt: slot.fin }, fin: { $gt: slot.debut }, ...notThis,
  })) {
    throw new AppError(409, 'Ce patient a déjà un rendez-vous à cette heure');
  }

  // L'index unique partiel {medecin, debut} interdit la double réservation
  try {
    const apt = await Appointment.create({
      medecin: doctorId, patient: patient._id, debut: slot.debut, fin: slot.fin, motif,
      statut: 'RESERVE', actif: true, creePar: user.id,
      historique: [{ statut: 'RESERVE', par: user.id }],
    });
    return toDto(apt, patient);
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(409, "Ce créneau vient d'être réservé par quelqu'un d'autre");
    }
    throw err;
  }
}

export async function book(user, { medecin, debut, patient: patientId, motif }) {
  const doctor = await Doctor.findOne({ _id: medecin, valide: true }).select('cabinet').lean();
  if (!doctor) throw new AppError(404, 'Médecin introuvable');

  if (user.role === 'SECRETAIRE' && !(await Cabinet.exists({ _id: doctor.cabinet, secretaires: user.id }))) {
    throw new AppError(403, "Ce médecin n'appartient pas à votre cabinet");
  }
  const patient = await resolvePatient(user, patientId);
  return createBooking({ user, doctorId: medecin, patient, debut, motif });
}

// Le patient notifié par la liste d'attente accepte le créneau qui lui est réservé
export async function acceptOffer(user, entryId) {
  await expireOffers();

  const entry = await Waitlist.findById(entryId);
  const patient = entry && (await Patient.findById(entry.patient));
  if (!entry || String(patient?.titulaire) !== user.id) throw new AppError(404, 'Inscription introuvable');

  if (entry.statut !== 'NOTIFIE' || !(entry.expireLe > new Date())) {
    throw new AppError(409, "Aucune offre en cours : elle a expiré ou a déjà été traitée");
  }

  const created = await createBooking({
    user, doctorId: entry.medecin, patient, debut: entry.creneauPropose,
    motif: "Créneau libéré (liste d'attente)", ignoreOffers: true,
  });
  await Waitlist.updateOne({ _id: entry._id }, { $set: { statut: 'ACCEPTE', actif: false } });
  return created;
}

// ---------- Cycle de vie ----------

export async function cancel(user, id) {
  const { apt, patient } = await loadAccessible(user, id);
  const now = new Date();
  const to = user.role === 'PATIENT' ? 'ANNULE_PATIENT' : 'ANNULE_CABINET';

  const err = transitionError(apt.statut, to, apt.debut, now);
  if (err) throw new AppError(409, err);
  if (user.role === 'PATIENT' && !patientCanModify(apt.debut, now)) {
    throw new AppError(403, `Annulation impossible moins de ${CANCEL_DEADLINE_HOURS} h avant le rendez-vous. Contactez le cabinet.`);
  }

  const updated = await applyStatus(apt, to, user.id);
  await notifyWaitlist(apt);
  return toDto(updated, patient);
}

export async function confirm(user, id) {
  const { apt, patient } = await loadAccessible(user, id);
  const err = transitionError(apt.statut, 'CONFIRME', apt.debut);
  if (err) throw new AppError(409, err);
  return toDto(await applyStatus(apt, 'CONFIRME', user.id), patient);
}

export async function setAttendance(user, id, statut) {
  const { apt, patient } = await loadAccessible(user, id);
  const err = transitionError(apt.statut, statut, apt.debut);
  if (err) throw new AppError(409, err);

  const updated = await applyStatus(apt, statut, user.id);
  if (statut === 'ABSENT') {
    await Patient.updateOne({ _id: apt.patient }, { $push: { absences: apt.debut } });
  }
  return toDto(updated, patient);
}

export async function reschedule(user, id, newDebut) {
  const { apt, patient } = await loadAccessible(user, id);
  const now = new Date();

  // On peut déplacer un rendez-vous réservé ou confirmé, qui n'a pas encore commencé
  if (!['RESERVE', 'CONFIRME'].includes(apt.statut) || apt.debut <= now) {
    throw new AppError(409, 'Ce rendez-vous ne peut plus être déplacé');
  }
  if (user.role === 'PATIENT' && !patientCanModify(apt.debut, now)) {
    throw new AppError(403, `Déplacement impossible moins de ${CANCEL_DEADLINE_HOURS} h avant le rendez-vous. Contactez le cabinet.`);
  }

  // 1. on réserve le nouveau créneau (mêmes règles), sans compter l'ancien rendez-vous
  const created = await createBooking({
    user, doctorId: apt.medecin, patient, debut: newDebut, motif: apt.motif,
    excludeId: apt._id, checkBlock: false,
  });

  // 2. on annule l'ancien ; en cas d'échec, on retire le nouveau
  try {
    await applyStatus(apt, user.role === 'PATIENT' ? 'ANNULE_PATIENT' : 'ANNULE_CABINET', user.id);
  } catch (e) {
    await Appointment.deleteOne({ _id: created.id });
    throw e;
  }
  await notifyWaitlist(apt);
  return created;
}

// ---------- Mes rendez-vous ----------

export async function listMine(user, periode) {
  const patients = await Patient.find({ titulaire: user.id }).select('_id').lean();
  const filter = { patient: { $in: patients.map((p) => p._id) } };
  const now = new Date();
  if (periode === 'a_venir') filter.debut = { $gt: now };
  if (periode === 'passes') filter.debut = { $lte: now };

  const items = await Appointment.find(filter)
    .select('medecin patient debut fin motif statut') // ni historique, ni notes
    .sort({ debut: periode === 'passes' ? -1 : 1 })
    .limit(100)
    .populate({
      path: 'medecin',
      select: 'user specialite cabinet',
      populate: [
        { path: 'user', select: 'nom' },
        { path: 'specialite', select: 'nom' },
        { path: 'cabinet', select: 'nom ville' },
      ],
    })
    .populate('patient', 'nom')
    .lean();

  return items.map((a) => ({
    id: a._id,
    debut: a.debut, fin: a.fin, motif: a.motif, statut: a.statut,
    patient: { id: a.patient._id, nom: a.patient.nom },
    medecin: {
      id: a.medecin._id,
      nom: a.medecin.user?.nom,
      specialite: a.medecin.specialite?.nom,
      cabinet: a.medecin.cabinet && `${a.medecin.cabinet.nom} (${a.medecin.cabinet.ville})`,
    },
  }));
}