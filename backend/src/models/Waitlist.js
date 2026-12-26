import mongoose from 'mongoose';

const waitlistSchema = new mongoose.Schema(
  {
    medecin: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    jour: { type: Date, required: true }, // minuit du jour concerné à Tunis, exprimé en UTC
    rang: { type: Number, required: true },
    statut: {
      type: String,
      enum: ['EN_ATTENTE', 'NOTIFIE', 'ACCEPTE', 'EXPIRE', 'ANNULE'],
      default: 'EN_ATTENTE',
    },
    actif: { type: Boolean, default: true }, // vrai tant que EN_ATTENTE ou NOTIFIE
    creneauPropose: { type: Date },          // début du créneau offert
    notifieLe: { type: Date },
    expireLe: { type: Date },                // notifieLe + 30 minutes
  },
  { timestamps: true }
);

waitlistSchema.index({ medecin: 1, jour: 1, rang: 1 });
waitlistSchema.index({ statut: 1, expireLe: 1 });
// Une seule inscription ACTIVE par patient, médecin et jour
waitlistSchema.index({ patient: 1, medecin: 1, jour: 1 }, { unique: true, partialFilterExpression: { actif: true } });

export default mongoose.model('Waitlist', waitlistSchema);