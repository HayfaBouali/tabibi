// Toutes les dates s'affichent à l'heure de Tunis (UTC+1 toute l'année).
const FUSEAU = 'Africa/Tunis';
const format = (options, langue = 'fr-FR') => new Intl.DateTimeFormat(langue, { timeZone: FUSEAU, ...options });

const heureF = format({ hour: '2-digit', minute: '2-digit' });
const longueF = format({ weekday: 'long', day: 'numeric', month: 'long' });
const courteF = format({ weekday: 'short', day: 'numeric', month: 'short' });
const semaineF = format({ weekday: 'short' });
const moisF = format({ month: 'short' });
const numeroF = format({ day: 'numeric' });
const isoF = format({ year: 'numeric', month: '2-digit', day: '2-digit' }, 'en-CA');

export const heure = (d) => heureF.format(new Date(d));
export const dateLongue = (d) => longueF.format(new Date(d));
export const dateCourte = (d) => courteF.format(new Date(d));
export const jourAbrege = (d) => semaineF.format(new Date(d)).replace('.', '');
export const moisAbrege = (d) => moisF.format(new Date(d)).replace('.', '');
export const numeroJour = (d) => numeroF.format(new Date(d));

/** « AAAA-MM-JJ » à Tunis. */
export const isoJour = (d = new Date()) => isoF.format(new Date(d));
export const midi = (jour) => new Date(`${jour}T12:00:00+01:00`);
export const ajouterJours = (jour, n) => isoJour(new Date(midi(jour).getTime() + n * 86_400_000));
export const instant = (jour, hm) => new Date(`${jour}T${hm}:00+01:00`).toISOString();
export const jourSemaine = (jour) => new Date(`${jour}T12:00:00Z`).getUTCDay(); // 0 = dimanche

export function delaiAvant(d) {
  const ms = new Date(d) - Date.now();
  if (ms < 0) return 'passé';
  const heures = Math.round(ms / 3_600_000);
  if (heures < 1) return "dans moins d'une heure";
  if (heures < 24) return `dans ${heures} h`;
  const jours = Math.round((midi(isoJour(d)) - midi(isoJour())) / 86_400_000);
  return jours <= 1 ? 'demain' : `dans ${jours} jours`;
}

export function age(dateNaissance) {
  const n = new Date(dateNaissance);
  const a = new Date();
  const anniversairePasse = a >= new Date(a.getFullYear(), n.getMonth(), n.getDate());
  return a.getFullYear() - n.getFullYear() - (anniversairePasse ? 0 : 1);
}
