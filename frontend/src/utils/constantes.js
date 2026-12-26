import { Baby, Eye, Flower2, HeartPulse, Smile, Sparkles, Stethoscope, Wind } from 'lucide-react';

export const VILLES = [
  'Tunis', 'Ariana', 'Ben Arous', 'La Manouba', 'Nabeul', 'Bizerte', 'Sousse', 'Monastir',
  'Mahdia', 'Sfax', 'Kairouan', 'Gabès', 'Gafsa', 'Médenine',
];
export const LANGUES = { ar: 'Arabe', fr: 'Français', en: 'Anglais', it: 'Italien' };
export const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
export const ROLES = { PATIENT: 'Patient', MEDECIN: 'Médecin', SECRETAIRE: 'Secrétaire', ADMIN: 'Administrateur' };

export const accueilDe = (role) =>
  ({ PATIENT: '/patient', MEDECIN: '/medecin', SECRETAIRE: '/secretariat', ADMIN: '/admin' })[role] ?? '/';

export const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

export const nomDe = (x) => (typeof x === 'string' ? x : x?.nom) ?? '';

export function iconeSpecialite(nom = '') {
  const n = nom.toLowerCase();
  if (n.includes('cardio')) return HeartPulse;
  if (n.includes('dent')) return Smile;
  if (n.includes('derma')) return Sparkles;
  if (n.includes('diatr')) return Baby;
  if (n.includes('ophtal')) return Eye;
  if (n.includes('gyn')) return Flower2;
  if (n.includes('pneumo')) return Wind;
  return Stethoscope;
}
