import mongoose from 'mongoose';

export const STATUTS = ['RESERVE', 'CONFIRME', 'HONORE', 'ABSENT', 'ANNULE_PATIENT', 'ANNULE_CABINET'];

const appointmentSchema = new mongoose.Schema(
  {
    medecin: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    debut: { type: Date, required: true },
    fin: { type: Date, required: true },
    motif: { type: String, trim: true },
    statut: { type: String, enum: STATUTS, default: 'RESERVE' },
    actif: { type: Boolean, default: true }, // false quand le rendez-vous est annulé
    rappelPour: { type: Date }, // début du rendez-vous pour lequel le rappel a été envoyé
    creePar: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    historique: [
      {
        statut: { type: String, enum: STATUTS },
        date: { type: Date, default: Date.now },
        par: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
  },
  { timestamps: true }
);

// Un créneau ne peut être réservé qu'une fois : unique sur {medecin, debut}
// uniquement pour les rendez-vous actifs (un créneau annulé redevient réservable)
appointmentSchema.index(
  { medecin: 1, debut: 1 },
  { unique: true, partialFilterExpression: { actif: true } }
);
appointmentSchema.index({ patient: 1, debut: -1 });
appointmentSchema.index({ medecin: 1, statut: 1 });

export default mongoose.model('Appointment', appointmentSchema);