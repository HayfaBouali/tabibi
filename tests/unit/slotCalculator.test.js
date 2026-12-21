import { describe, test, expect } from '@jest/globals';
import { computeSlots } from '../../src/services/slotCalculator.js';

// Lundi : 09h-12h et 14h-17h (30 min) ; mercredi : 09h-13h (20 min) — heures de Tunis
const schedules = [
  { jourSemaine: 1, heureDebut: '09:00', heureFin: '12:00', dureeConsultation: 30 },
  { jourSemaine: 1, heureDebut: '14:00', heureFin: '17:00', dureeConsultation: 30 },
  { jourSemaine: 3, heureDebut: '09:00', heureFin: '13:00', dureeConsultation: 20 },
];

const now = new Date('2026-12-19T10:00:00Z'); // un samedi
const monday = { from: '2026-12-21', to: '2026-12-21' };

describe('computeSlots', () => {
  test('un lundi complet donne 12 créneaux, en heure de Tunis', () => {
    const slots = computeSlots({ schedules, ...monday, now });
    expect(slots).toHaveLength(12);
    expect(slots[0].heure).toBe('09:00');
    expect(slots[0].debut.toISOString()).toBe('2026-12-21T08:00:00.000Z');
    expect(slots[11].heure).toBe('16:30');
  });

  test('une semaine : lundi (12) + mercredi (12), rien le week-end', () => {
    const slots = computeSlots({ schedules, from: '2026-12-21', to: '2026-12-27', now });
    expect(slots).toHaveLength(24);
  });

  test('un rendez-vous existant retire son créneau', () => {
    const appointments = [
      { debut: new Date('2026-12-21T08:30:00Z'), fin: new Date('2026-12-21T09:00:00Z') }, // 09:30-10:00
    ];
    const slots = computeSlots({ schedules, appointments, ...monday, now });
    expect(slots).toHaveLength(11);
    expect(slots.map((s) => s.heure)).not.toContain('09:30');
  });

  test('un rendez-vous plus long bloque les deux créneaux qu\'il chevauche', () => {
    const appointments = [
      { debut: new Date('2026-12-21T08:00:00Z'), fin: new Date('2026-12-21T08:45:00Z') }, // 09:00-09:45
    ];
    const slots = computeSlots({ schedules, appointments, ...monday, now });
    expect(slots).toHaveLength(10);
    expect(slots.map((s) => s.heure)).not.toContain('09:00');
    expect(slots.map((s) => s.heure)).not.toContain('09:30');
  });

  test('une absence sur toute la journée supprime tous les créneaux', () => {
    const absences = [
      { debut: new Date('2026-12-20T23:00:00Z'), fin: new Date('2026-12-21T23:00:00Z') }, // lundi entier à Tunis
    ];
    expect(computeSlots({ schedules, absences, ...monday, now })).toHaveLength(0);
  });

  test('une absence partielle ne retire que les créneaux qui la chevauchent', () => {
    const absences = [
      { debut: new Date('2026-12-21T09:00:00Z'), fin: new Date('2026-12-21T11:30:00Z') }, // 10:00-12:30
    ];
    const slots = computeSlots({ schedules, absences, ...monday, now });
    const heures = slots.map((s) => s.heure);
    expect(slots).toHaveLength(8);
    expect(heures).toContain('09:30'); // finit à 10:00 pile : reste disponible
    expect(heures).not.toContain('10:00');
    expect(heures).not.toContain('11:30');
    expect(heures).toContain('14:00');
  });

  test('les créneaux déjà commencés ou passés sont exclus', () => {
    const later = new Date('2026-12-21T08:40:00Z'); // lundi 09:40 à Tunis
    const slots = computeSlots({ schedules, ...monday, now: later });
    expect(slots).toHaveLength(10);
    expect(slots[0].heure).toBe('10:00');
  });

  test('une durée qui ne divise pas la plage laisse un reste inutilisé', () => {
    const odd = [{ jourSemaine: 1, heureDebut: '09:00', heureFin: '10:00', dureeConsultation: 25 }];
    const slots = computeSlots({ schedules: odd, ...monday, now });
    expect(slots.map((s) => s.heure)).toEqual(['09:00', '09:25']);
  });

  test('un agenda vide ne donne aucun créneau', () => {
    expect(computeSlots({ schedules: [], ...monday, now })).toEqual([]);
  });

  test('les créneaux sont renvoyés par ordre chronologique', () => {
    const slots = computeSlots({ schedules, from: '2026-12-21', to: '2026-12-27', now });
    const times = slots.map((s) => s.debut.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});