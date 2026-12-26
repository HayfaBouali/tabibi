import { Doctor, Appointment, Cabinet } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { getAvailableSlots } from './availability.service.js';
import { TIMEZONE, tunisToUtc, tunisDateString, tunisTimeString, addDays } from '../utils/timezone.js';

async function resolveDoctor(user, medecinId) {
  if (user.role === 'MEDECIN') {
    const doctor = await Doctor.findOne({ user: user.id }).select('_id cabinet').lean();
    if (!doctor) throw new AppError(404, 'Profil médecin introuvable');
    if (medecinId && String(doctor._id) !== medecinId) {
      throw new AppError(403, 'Vous ne pouvez consulter que votre propre planning');
    }
    return doctor;
  }

  // SECRETAIRE : uniquement les médecins de son cabinet
  if (!medecinId) throw new AppError(400, 'Le paramètre medecin est requis');
  const doctor = await Doctor.findOne({ _id: medecinId, valide: true }).select('_id cabinet').lean();
  if (!doctor) throw new AppError(404, 'Médecin introuvable');
  if (!(await Cabinet.exists({ _id: doctor.cabinet, secretaires: user.id }))) {
    throw new AppError(403, "Ce médecin n'appartient pas à votre cabinet");
  }
  return doctor;
}

export async function dayPlanning(user, { medecin, jour }) {
  const doctor = await resolveDoctor(user, medecin);
  const day = jour ?? tunisDateString(new Date());
  const start = tunisToUtc(day);
  const end = tunisToUtc(addDays(day, 1));

  const [appointments, free] = await Promise.all([
    Appointment.find({ medecin: doctor._id, actif: true, debut: { $gte: start, $lt: end } })
      .select('debut fin motif statut patient') // jamais de notes, de téléphone ni de date de naissance
      .populate('patient', 'nom')
      .sort({ debut: 1 })
      .lean(),
    getAvailableSlots(doctor._id, { from: day, to: day }),
  ]);

  const resume = { total: appointments.length };
  for (const a of appointments) resume[a.statut] = (resume[a.statut] ?? 0) + 1;

  return {
    medecin: String(doctor._id),
    jour: day,
    timezone: TIMEZONE,
    rendezVous: appointments.map((a) => ({
      id: a._id,
      heure: tunisTimeString(a.debut),
      debut: a.debut,
      fin: a.fin,
      patient: a.patient?.nom,
      motif: a.motif,
      statut: a.statut,
    })),
    creneauxLibres: free.slots.map((s) => ({ heure: s.heure, debut: s.debut, fin: s.fin })),
    resume,
  };
}