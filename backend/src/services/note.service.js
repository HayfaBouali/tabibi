import { Doctor, Appointment, ConsultationNote } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

const toDto = (n) => ({ id: n._id, appointment: n.appointment, contenu: n.contenu, misAJourLe: n.updatedAt });

// Le rendez-vous doit appartenir au médecin connecté (sinon 404, sans révéler son existence)
async function ownAppointment(userId, appointmentId) {
  const doctor = await Doctor.findOne({ user: userId }).select('_id').lean();
  if (!doctor) throw new AppError(404, 'Profil médecin introuvable');

  const apt = await Appointment.findOne({ _id: appointmentId, medecin: doctor._id }).select('statut').lean();
  if (!apt) throw new AppError(404, 'Rendez-vous introuvable');
  return { doctor, apt };
}

export async function saveNote(userId, appointmentId, contenu) {
  const { doctor, apt } = await ownAppointment(userId, appointmentId);
  if (apt.statut !== 'HONORE') {
    throw new AppError(409, 'Une note ne peut être ajoutée que pour un patient marqué « venu »');
  }
  const note = await ConsultationNote.findOneAndUpdate(
    { appointment: apt._id, medecin: doctor._id },
    { $set: { contenu } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
  return toDto(note);
}

export async function getNote(userId, appointmentId) {
  const { doctor, apt } = await ownAppointment(userId, appointmentId);
  const note = await ConsultationNote.findOne({ appointment: apt._id, medecin: doctor._id });
  if (!note) throw new AppError(404, 'Aucune note pour ce rendez-vous');
  return toDto(note);
}