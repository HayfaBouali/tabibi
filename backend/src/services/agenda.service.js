import { Doctor, Schedule, Absence, Appointment } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

async function doctorIdOf(userId) {
  const d = await Doctor.findOne({ user: userId }).select('_id').lean();
  if (!d) throw new AppError(404, 'Profil médecin introuvable');
  return d._id;
}

const blockDto = (b) => ({
  jourSemaine: b.jourSemaine,
  heureDebut: b.heureDebut,
  heureFin: b.heureFin,
  dureeConsultation: b.dureeConsultation,
});

const absenceDto = (a) => ({ id: a._id, debut: a.debut, fin: a.fin, motif: a.motif });

// ---------- Agenda type ----------

export async function getSchedule(userId) {
  const medecin = await doctorIdOf(userId);
  const blocks = await Schedule.find({ medecin }).sort({ jourSemaine: 1, heureDebut: 1 }).lean();
  return { blocks: blocks.map(blockDto) };
}

export async function replaceSchedule(userId, blocks) {
  const medecin = await doctorIdOf(userId);
  const old = await Schedule.find({ medecin }).select('_id').lean();

  // On insère d'abord les nouvelles plages, puis on supprime les anciennes
  if (blocks.length) {
    await Schedule.insertMany(blocks.map((b) => ({ ...b, medecin })));
  }
  await Schedule.deleteMany({ _id: { $in: old.map((o) => o._id) } });

  return getSchedule(userId);
}

// ---------- Absences ----------

export async function listAbsences(userId) {
  const medecin = await doctorIdOf(userId);
  const absences = await Absence.find({ medecin, fin: { $gte: new Date() } }).sort({ debut: 1 }).lean();
  return absences.map(absenceDto);
}

export async function createAbsence(userId, { debut, fin, motif }) {
  const medecin = await doctorIdOf(userId);

  if (await Absence.exists({ medecin, debut: { $lt: fin }, fin: { $gt: debut } })) {
    throw new AppError(409, 'Cette période chevauche une absence existante');
  }
  const absence = await Absence.create({ medecin, debut, fin, motif });

  const rendezVousAffectes = await Appointment.countDocuments({
    medecin, actif: true, debut: { $lt: fin }, fin: { $gt: debut },
  });
  return { ...absenceDto(absence), rendezVousAffectes };
}

export async function deleteAbsence(userId, absenceId) {
  const medecin = await doctorIdOf(userId);
  const { deletedCount } = await Absence.deleteOne({ _id: absenceId, medecin });
  if (!deletedCount) throw new AppError(404, 'Absence introuvable');
}