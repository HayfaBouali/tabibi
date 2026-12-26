// Détection déterministe des urgences, AVANT tout appel au modèle.
// ⚠️ À VALIDER par Hayfa (locutrice du dialecte) : liste de départ, à compléter.
// Les motifs s'appliquent au texte normalisé : minuscules, sans accents ni ponctuation.
const MOTIFS = [
  // Français
  /douleurs? (thoraciques?|(a|dans) la poitrine)/,
  /(mal|serrement|oppression) (a|dans) la poitrine/,
  /(difficultes?|du mal) a respirer/,
  /arrive (pas|plus) a respirer/,
  /peu[xt] (pas|plus) respirer/,
  /\b(etouffe|etouffement)\b/,
  /perte de connaissance|perdu connaissance|evanoui|inconscient/,
  /saignement (abondant|important)|saigne (beaucoup|abondamment)|hemorragie/,
  /\bavc\b|attaque cerebrale|paralysie (soudaine|brutale)/,
  /crise cardiaque|infarctus/,
  /convulsion/,
  /overdose|surdose|(pris|avale) trop de (medicaments|cachets|comprimes)/,
  /suicid|envie de mourir|(veux|vais) me tuer|mettre fin a (mes jours|ma vie)/,

  // Dialecte tunisien : douleur (wja3, youja3) + poitrine (sder, sdar), dans les deux ordres
  /(wj[aei]3|[ou]ja3|mawjou3)[a-z0-9 ]{0,20}(sder|sdar|sadr|sdri|sedr)/,
  /(sder|sdar|sadr|sdri|sedr)[a-z0-9 ]{0,20}(wj[aei]3|[ou]ja3|mawjou3)/,
  // Respiration
  /ma ?(n+aj+[ae]?m ?ch|n[9kq]adech)[a-z0-9 ]{0,15}t?naf+[aei]?s/,
  /(nafas|nefes|nafsi|nefsi) (ma9tou3|maktou3|we9ef|wa9ef)/,
  /(dhi9|dhik|di9)a? (fi )?(nafas|nefes|tnaf+es|tanaf+os)/,
  // Perte de connaissance, saignement, coeur ou cerveau, idées suicidaires
  /(ghab|ghabet|fa9ed|faked)[a-z0-9 ]{0,12}wa3[iy]/,
  /ma ?[yt]fi9ch/,
  /(barcha|yasser|yeser) damm?\b|\bdamm? (barcha|yasser|yeser)|nazif/,
  /jalta|jelta|(sakta|nawba) (9albiya|kalbiya)/,
  /(nheb|n7eb|bech|besh) (nmout|n[ao]?[9kq] ?tel (rou7i|rouhi|ro7i))|nanta[7h]er|intihar/,
];

export const REPONSE_URGENCE =
  'Cela peut être une urgence. Appelez immédiatement le 190 (SAMU) ou rendez-vous aux urgences les plus proches. ' +
  'Je ne peux pas poser de diagnostic ni donner de conseil médical, et je ne propose pas de rendez-vous dans ce cas.';

export const normaliser = (texte) =>
  String(texte ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/['’\-_.,;:!?()"]+/g, ' ')
    .replace(/\s+/g, ' ');

export function detectEmergency(texte) {
  const propre = normaliser(texte);
  return MOTIFS.some((motif) => motif.test(propre));
}