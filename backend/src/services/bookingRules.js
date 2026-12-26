const DAY_MS = 24 * 60 * 60 * 1000;

export const MAX_UPCOMING_PER_DOCTOR = 2;
export const ABSENCES_BEFORE_BLOCK = 3;
export const BLOCK_WINDOW_MONTHS = 6;
export const BLOCK_DAYS = 30;

/**
 * Renvoie la date de fin du blocage de réservation en ligne, ou null.
 * Blocage : au moins 3 absences dans les 6 derniers mois ; il dure 30 jours
 * à partir de la dernière absence.
 */
export function bookingBlockedUntil(absences = [], now = new Date()) {
  const windowStart = new Date(now);
  windowStart.setUTCMonth(windowStart.getUTCMonth() - BLOCK_WINDOW_MONTHS);

  const recent = absences
    .map((a) => new Date(a))
    .filter((d) => d > windowStart && d <= now)
    .sort((a, b) => a - b);

  if (recent.length < ABSENCES_BEFORE_BLOCK) return null;

  const until = new Date(recent[recent.length - 1].getTime() + BLOCK_DAYS * DAY_MS);
  return until > now ? until : null;
}