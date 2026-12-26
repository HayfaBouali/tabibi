import mongoose from 'mongoose';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

const scheduleSchema = new mongoose.Schema(
  {
    medecin: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    jourSemaine: { type: Number, min: 0, max: 6, required: true }, // 0 = dimanche
    heureDebut: { type: String, match: HHMM, required: true },    // "09:00" (heure de Tunis)
    heureFin: { type: String, match: HHMM, required: true },
    dureeConsultation: { type: Number, min: 5, default: 30 },     // en minutes
  },
  { timestamps: true }
);

scheduleSchema.index({ medecin: 1, jourSemaine: 1 });

export default mongoose.model('Schedule', scheduleSchema);