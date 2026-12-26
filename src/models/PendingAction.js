import mongoose from 'mongoose';

const pendingActionSchema = new mongoose.Schema(
  {
    utilisateur: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    outil: { type: String, enum: ['prendre_rendez_vous', 'annuler_rendez_vous'], required: true },
    parametres: { type: mongoose.Schema.Types.Mixed, required: true },
    resume: { type: String, required: true },
    statut: {
      type: String,
      enum: ['EN_ATTENTE', 'CONFIRMEE', 'ANNULEE', 'EXPIREE'],
      default: 'EN_ATTENTE',
    },
    expireLe: { type: Date, required: true },
    traiteeLe: Date,
    erreur: String,
  },
  { timestamps: true },
);

pendingActionSchema.index({ utilisateur: 1, statut: 1 });

export const PendingAction = mongoose.model('PendingAction', pendingActionSchema);