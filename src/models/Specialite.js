import mongoose from 'mongoose';

const specialiteSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, unique: true, trim: true },
    description: { type: String, trim: true }, // en langage simple (pour la resource MCP)
  },
  { timestamps: true }
);

export default mongoose.model('Specialite', specialiteSchema);