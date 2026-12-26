import mongoose from 'mongoose';

const absenceSchema = new mongoose.Schema(
  {
    medecin: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    debut: { type: Date, required: true },
    fin: { type: Date, required: true },
    motif: { type: String, trim: true }, // congés, formation...
  },
  { timestamps: true }
);

absenceSchema.index({ medecin: 1, debut: 1, fin: 1 });

export default mongoose.model('Absence', absenceSchema);