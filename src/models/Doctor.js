import mongoose from 'mongoose';

const doctorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    specialite: { type: mongoose.Schema.Types.ObjectId, ref: 'Specialite', required: true },
    numeroOrdre: { type: String, required: true, unique: true, trim: true },
    cabinet: { type: mongoose.Schema.Types.ObjectId, ref: 'Cabinet', required: true },
    tarif: { type: Number, min: 0, required: true },
    langues: { type: [String], default: ['français'] },
    conventionne: { type: Boolean, default: false }, // conventionnement CNAM
     presentation: { type: String, trim: true, maxlength: 1000 }, // texte libre du médecin : non fiable
    valide: { type: Boolean, default: false },       // validé par l'administrateur
  },
  { timestamps: true }
);

doctorSchema.index({ specialite: 1, cabinet: 1, valide: 1 });

export default mongoose.model('Doctor', doctorSchema);