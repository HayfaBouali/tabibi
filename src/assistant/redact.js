// Masque les coordonnées avant l'envoi au fournisseur ET avant le stockage.
// Les dates (2026-12-24, 24/12/2026) et les heures ne sont pas touchées.
const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/gi;
const TELEPHONE =
  /(?:\+|00)216[ .-]?(?:\d[ .-]?){7}\d|(?<!\d)\d{2}[ .-]\d{3}[ .-]\d{3}(?!\d)|(?<!\d)\d{2}(?:[ .-]\d{2}){3}(?!\d)/g;
const LONG_NOMBRE = /\d{8,}/g;

export const redactPii = (texte) =>
  String(texte ?? '')
    .replace(EMAIL, '[email masqué]')
    .replace(TELEPHONE, '[numéro masqué]')
    .replace(LONG_NOMBRE, '[numéro masqué]');