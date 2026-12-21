import { Doctor, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

export async function listDoctors({ valide, page, limit }) {
  const filter = valide === undefined ? {} : { valide };
  const [docs, total] = await Promise.all([
    Doctor.find(filter)
      .populate('user', 'nom email telephone actif')
      .populate('specialite', 'nom')
      .populate('cabinet', 'nom ville')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Doctor.countDocuments(filter),
  ]);

  return {
    data: docs.map((d) => ({
      id: d._id,
      userId: d.user._id,
      nom: d.user.nom,
      email: d.user.email,
      telephone: d.user.telephone,
      actif: d.user.actif,
      specialite: d.specialite?.nom,
      cabinet: d.cabinet && `${d.cabinet.nom} (${d.cabinet.ville})`,
      numeroOrdre: d.numeroOrdre,
      tarif: d.tarif,
      valide: d.valide,
    })),
    page, limit, total, pages: Math.ceil(total / limit),
  };
}

export async function setValidation(doctorId, valide) {
  const d = await Doctor.findByIdAndUpdate(doctorId, { valide }, { new: true });
  if (!d) throw new AppError(404, 'Médecin introuvable');
  return { id: d._id, valide: d.valide };
}

export async function setSuspension(userId, actif, adminId) {
  if (String(userId) === String(adminId)) {
    throw new AppError(400, 'Vous ne pouvez pas modifier votre propre compte');
  }
  const user = await User.findById(userId);
  if (!user) throw new AppError(404, 'Utilisateur introuvable');
  if (user.role === 'ADMIN') throw new AppError(403, 'Un compte administrateur ne peut pas être suspendu');

  user.actif = actif;
  if (!actif) user.refreshTokenHash = undefined; // coupe le renouvellement du token
  await user.save();
  return { id: user._id, nom: user.nom, role: user.role, actif: user.actif };
}