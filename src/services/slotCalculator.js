import { tunisToUtc, addDays, weekdayOf, toMinutes, fromMinutes } from '../utils/timezone.js';

const overlaps = (aDebut, aFin, bDebut, bFin) => aDebut < bFin && aFin > bDebut;

/**
 * Calcule les créneaux libres : agenda type − absences − rendez-vous existants.
 *
 * @param {Array}  schedules    [{ jourSemaine, heureDebut, heureFin, dureeConsultation }] (heures de Tunis)
 * @param {Array}  absences     [{ debut: Date, fin: Date }]
 * @param {Array}  appointments [{ debut: Date, fin: Date }] (rendez-vous actifs uniquement)
 * @param {string} from, to     "AAAA-MM-JJ" (jours de Tunis, bornes incluses)
 * @param {Date}   now          les créneaux déjà commencés sont exclus
 */
export function computeSlots({ schedules, absences = [], appointments = [], from, to, now = new Date() }) {
  const slots = [];

  for (let day = from; day <= to; day = addDays(day, 1)) {
    const blocks = schedules
      .filter((s) => s.jourSemaine === weekdayOf(day))
      .sort((a, b) => toMinutes(a.heureDebut) - toMinutes(b.heureDebut));

    for (const block of blocks) {
      const end = toMinutes(block.heureFin);
      for (let m = toMinutes(block.heureDebut); m + block.dureeConsultation <= end; m += block.dureeConsultation) {
        const heure = fromMinutes(m);
        const debut = tunisToUtc(day, heure);
        const fin = new Date(debut.getTime() + block.dureeConsultation * 60000);

        if (debut <= now) continue;
        if (absences.some((a) => overlaps(debut, fin, a.debut, a.fin))) continue;
        if (appointments.some((a) => overlaps(debut, fin, a.debut, a.fin))) continue;

        slots.push({ debut, fin, jour: day, heure });
      }
    }
  }
  return slots;
}