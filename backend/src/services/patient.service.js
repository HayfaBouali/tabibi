import { Patient } from '../models/index.js';

const vueProche = (p) => ({ id: p._id, nom: p.nom, dateNaissance: p.dateNaissance });

export async function listRelatives(userId) {
  // user: null = un proche sans compte (donc pas moi-même)
  const proches = await Patient.find({ titulaire: userId, user: null })
    .select('nom dateNaissance')
    .sort({ nom: 1 })
    .lean();
  return proches.map(vueProche);
}

export async function addRelative(userId, { nom, dateNaissance }) {
  // Le titulaire vient du token, jamais du corps de la requête
  const proche = await Patient.create({ titulaire: userId, nom, dateNaissance });
  return vueProche(proche);
}