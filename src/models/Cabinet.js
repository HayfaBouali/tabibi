import mongoose from 'mongoose';

const cabinetSchema = new mongoose.Schema(
  {
    nom: { type: String, required: true, trim: true },
    adresse: { type: String, required: true, trim: true },
    ville: { type: String, required: true, trim: true },
    location: {
      type: { type: String, enum: ['Point'], required: true, default: 'Point' },
      coordinates: { type: [Number], required: true }, // [longitude, latitude]
    },
    secretaires: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

cabinetSchema.index({ location: '2dsphere' });
cabinetSchema.index({ ville: 1 });

export default mongoose.model('Cabinet', cabinetSchema);