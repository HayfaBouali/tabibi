import { Doctor, Cabinet, Specialite, User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import bcrypt from 'bcrypt';
// Collation française : insensible à la casse et aux accents
const FR = { locale: 'fr', strength: 1 };
const isObjectId = (v) => /^[0-9a-fA-F]{24}$/.test(v);

// Projection : uniquement les champs publics (ni numéro d'Ordre, ni téléphone, ni email)
const PUBLIC_FIELDS = 'user specialite cabinet tarif langues conventionne presentation';

const withRelations = (query) =>
  query
    .select(PUBLIC_FIELDS)
    .populate('user', 'nom')
    .populate('specialite', 'nom')
    .populate('cabinet', 'nom adresse ville location');

const toPublic = (d) => ({
  id: d._id,
  nom: d.user?.nom,
  specialite: d.specialite && { id: d.specialite._id, nom: d.specialite.nom },
  cabinet: d.cabinet && {
    id: d.cabinet._id,
    nom: d.cabinet.nom,
    adresse: d.cabinet.adresse,
    ville: d.cabinet.ville,
    location: d.cabinet.location,
  },
  tarif: d.tarif,
  langues: d.langues,
  conventionne: d.conventionne,
  presentation: d.presentation,
});

const emptyPage = (page, limit) => ({ data: [], page, limit, total: 0, pages: 0 });

export async function search({ specialite, ville, langue, conventionne, tarifMax, page, limit }) {
  const activeUsers = await User.find({ role: 'MEDECIN', actif: true }).select('_id').lean();
  const filter = { valide: true, user: { $in: activeUsers.map((u) => u._id) } };

  if (specialite) {
    const id = isObjectId(specialite)
      ? specialite
      : (await Specialite.findOne({ nom: specialite }).collation(FR).select('_id').lean())?._id;
    if (!id) return emptyPage(page, limit);
    filter.specialite = id;
  }

  if (ville) {
    const cabinets = await Cabinet.find({ ville }).collation(FR).select('_id').lean();
    if (!cabinets.length) return emptyPage(page, limit);
    filter.cabinet = { $in: cabinets.map((c) => c._id) };
  }

  if (langue) filter.langues = langue;
  if (conventionne !== undefined) filter.conventionne = conventionne;
  if (tarifMax !== undefined) filter.tarif = { $lte: tarifMax };

  const [docs, total] = await Promise.all([
    withRelations(Doctor.find(filter))
      .collation(FR)
      .sort({ tarif: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Doctor.countDocuments(filter).collation(FR),
  ]);

  return { data: docs.map(toPublic), page, limit, total, pages: Math.ceil(total / limit) };
}

export async function getById(id) {
  const doc = await withRelations(Doctor.findOne({ _id: id, valide: true })).lean();
  if (!doc || !(await User.exists({ _id: doc.user._id, actif: true }))) {
    throw new AppError(404, 'Médecin introuvable');
  }
  return toPublic(doc);
}
// ---------- Inscription et profil du médecin ----------

async function resolveCabinet({ cabinetId, cabinet }) {
  if (cabinetId) {
    if (!(await Cabinet.exists({ _id: cabinetId }))) throw new AppError(404, 'Cabinet introuvable');
    return { id: cabinetId, created: false };
  }
  const c = await Cabinet.create({
    nom: cabinet.nom,
    adresse: cabinet.adresse,
    ville: cabinet.ville,
    location: { type: 'Point', coordinates: [cabinet.longitude, cabinet.latitude] },
  });
  return { id: c._id, created: true };
}

export async function registerDoctor(data) {
  if (!(await Specialite.exists({ _id: data.specialite }))) {
    throw new AppError(400, 'Spécialité inconnue');
  }
  const hash = await bcrypt.hash(data.motDePasse, 10);
  const user = await User.create({
    nom: data.nom, email: data.email, telephone: data.telephone, motDePasse: hash, role: 'MEDECIN',
  });

  let cabinet;
  try {
    cabinet = await resolveCabinet(data);
    await Doctor.create({
      user: user._id,
      specialite: data.specialite,
      numeroOrdre: data.numeroOrdre,
      cabinet: cabinet.id,
      tarif: data.tarif,
      langues: data.langues,
      conventionne: data.conventionne, // valide = false par défaut
    });
  } catch (err) {
    await User.deleteOne({ _id: user._id });
    if (cabinet?.created) await Cabinet.deleteOne({ _id: cabinet.id });
    throw err;
  }
  return { message: "Inscription enregistrée. Votre compte sera activé après validation par l'administrateur." };
}

export async function getOwnProfile(userId) {
  const d = await Doctor.findOne({ user: userId })
    .populate('user', 'nom email telephone')
    .populate('specialite', 'nom')
    .populate('cabinet', 'nom adresse ville location')
    .lean();
  if (!d) throw new AppError(404, 'Profil médecin introuvable');
  return {
    id: d._id,
    nom: d.user.nom,
    email: d.user.email,
    telephone: d.user.telephone,
    specialite: { id: d.specialite._id, nom: d.specialite.nom },
    cabinet: {
      id: d.cabinet._id, nom: d.cabinet.nom, adresse: d.cabinet.adresse,
      ville: d.cabinet.ville, location: d.cabinet.location,
    },
    numeroOrdre: d.numeroOrdre,
    tarif: d.tarif,
    langues: d.langues,
    conventionne: d.conventionne,
    presentation: d.presentation,
    valide: d.valide,
  };
}

export async function updateOwnProfile(userId, data) {
  const doc = await Doctor.findOne({ user: userId });
  if (!doc) throw new AppError(404, 'Profil médecin introuvable');

  if (data.specialite) {
    if (!(await Specialite.exists({ _id: data.specialite }))) throw new AppError(400, 'Spécialité inconnue');
    doc.specialite = data.specialite;
  }
  if (data.tarif !== undefined) doc.tarif = data.tarif;
  if (data.langues) doc.langues = data.langues;
  if (data.conventionne !== undefined) doc.conventionne = data.conventionne;
    if (data.presentation !== undefined) doc.presentation = data.presentation;
  if (data.cabinetId || data.cabinet) doc.cabinet = (await resolveCabinet(data)).id;

  await doc.save();
  return getOwnProfile(userId);
}