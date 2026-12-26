import mongoose from 'mongoose';

const toolLogSchema = new mongoose.Schema(
  {
    utilisateur: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: String,
    outil: { type: String, required: true },
    parametres: { type: mongoose.Schema.Types.Mixed, default: {} },
    dureeMs: Number,
    resultat: { type: String, enum: ['OK', 'REFUSE', 'ERREUR'], required: true },
    resume: String,
    erreur: String,
  },
  { collection: 'tool_logs', timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);

toolLogSchema.index({ createdAt: -1 });
toolLogSchema.index({ outil: 1 });

export const ToolLog = mongoose.model('ToolLog', toolLogSchema);