import { Specialite, Doctor } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

const toDto = (s) => ({ id: s._id, nom: s.nom, description: s.description });

export async function list() {
  const items = await Specialite.find().sort({ nom: 1 }).lean();
  return items.map(toDto);
}

export async function create(data) {
  return toDto(await Specialite.create(data));
}

export async function update(id, data) {
  const s = await Specialite.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  if (!s) throw new AppError(404, 'Spécialité introuvable');
  return toDto(s);
}

export async function remove(id) {
  if (await Doctor.exists({ specialite: id })) {
    throw new AppError(409, 'Impossible de supprimer : des médecins utilisent cette spécialité');
  }
  const { deletedCount } = await Specialite.deleteOne({ _id: id });
  if (!deletedCount) throw new AppError(404, 'Spécialité introuvable');
}