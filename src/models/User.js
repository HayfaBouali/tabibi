import mongoose from 'mongoose';

export const ROLES = ['PATIENT', 'MEDECIN', 'SECRETAIRE', 'ADMIN'];

const userSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    telephone: { type: String, trim: true },
    motDePasse: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
    actif: { type: Boolean, default: true },
     refreshTokenHash: { type: String, select: false },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);