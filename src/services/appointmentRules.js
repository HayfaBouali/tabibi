export const CANCEL_DEADLINE_HOURS = 12;
const HOUR_MS = 60 * 60 * 1000;

// Cycle de vie : RESERVE -> CONFIRME -> HONORE | ABSENT ; annulation possible avant la consultation.
// Le rappel (CONFIRME) est facultatif : le médecin peut marquer venu/absent depuis RESERVE.
const ALLOWED = {
  RESERVE: ['CONFIRME', 'HONORE', 'ABSENT', 'ANNULE_PATIENT', 'ANNULE_CABINET'],
  CONFIRME: ['HONORE', 'ABSENT', 'ANNULE_PATIENT', 'ANNULE_CABINET'],
};

// Renvoie un message d'erreur, ou null si la transition est permise
export function transitionError(from, to, debut, now = new Date()) {
  if (!ALLOWED[from]?.includes(to)) return `Transition impossible : ${from} → ${to}`;

  const started = new Date(debut) <= now;
  if ((to === 'HONORE' || to === 'ABSENT') && !started) {
    return "La consultation n'a pas encore eu lieu";
  }
  if ((to === 'CONFIRME' || to.startsWith('ANNULE')) && started) {
    return 'Le rendez-vous a déjà commencé';
  }
  return null;
}

// Un patient peut annuler ou déplacer jusqu'à 12 h avant le rendez-vous
export function patientCanModify(debut, now = new Date()) {
  return new Date(debut).getTime() - now.getTime() >= CANCEL_DEADLINE_HOURS * HOUR_MS;
}