export const TIMEZONE = 'Africa/Tunis';

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});

function partsOf(date) {
  const p = {};
  for (const { type, value } of formatter.formatToParts(date)) p[type] = value;
  return p;
}

// Décalage (en ms) entre l'heure de Tunis et l'UTC à cet instant (+1 h en Tunisie)
function offsetMs(date) {
  const p = partsOf(date);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

// "2026-12-21" + "09:00" (heure de Tunis) -> Date UTC
export function tunisToUtc(dateStr, hhmm = '00:00') {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [h, mi] = hhmm.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  let utc = guess - offsetMs(new Date(guess));
  utc = guess - offsetMs(new Date(utc)); // second passage : sûr même si le décalage change
  return new Date(utc);
}

// Date UTC -> "AAAA-MM-JJ" dans le fuseau de Tunis
export function tunisDateString(date) {
  const p = partsOf(date);
  return `${p.year}-${p.month}-${p.day}`;
}

// Date UTC -> "HH:mm" dans le fuseau de Tunis
export function tunisTimeString(date) {
  const p = partsOf(date);
  return `${p.hour}:${p.minute}`;
}

// 0 = dimanche ... 6 = samedi
export function weekdayOf(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// Nombre de jours de la plage, bornes incluses
export function daysBetween(from, to) {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000) + 1;
}

export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const fromMinutes = (min) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;