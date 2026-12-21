import mongoose from 'mongoose';

const patientSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // vide pour un proche sans compte
    titulaire: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    nom: { type: String, required: true, trim: true },
    dateNaissance: { type: Date },
    absences: [{ type: Date }], // dates des rendez-vous marqués ABSENT
  },
  { timestamps: true }
);

patientSchema.index({ titulaire: 1 });

export default mongoose.model('Patient', patientSchema);