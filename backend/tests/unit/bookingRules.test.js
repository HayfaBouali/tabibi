import { describe, test, expect } from '@jest/globals';
import { bookingBlockedUntil } from '../../src/services/bookingRules.js';

const now = new Date('2026-12-19T10:00:00Z');

describe('bookingBlockedUntil (3 absences en 6 mois)', () => {
  test('moins de 3 absences : pas de blocage', () => {
    const absences = ['2026-12-01T09:00:00Z', '2026-12-10T09:00:00Z'];
    expect(bookingBlockedUntil(absences, now)).toBeNull();
  });

  test("3 absences récentes : bloqué 30 jours après la dernière", () => {
    const absences = ['2026-11-01T09:00:00Z', '2026-11-20T09:00:00Z', '2026-12-09T09:00:00Z'];
    expect(bookingBlockedUntil(absences, now).toISOString()).toBe('2027-01-08T09:00:00.000Z');
  });

  test('les dates peuvent arriver dans le désordre', () => {
    const absences = ['2026-12-09T09:00:00Z', '2026-11-01T09:00:00Z', '2026-11-20T09:00:00Z'];
    expect(bookingBlockedUntil(absences, now).toISOString()).toBe('2027-01-08T09:00:00.000Z');
  });

  test('le blocage de 30 jours est terminé : réservation à nouveau possible', () => {
    const absences = ['2026-08-01T09:00:00Z', '2026-09-10T09:00:00Z', '2026-10-25T09:00:00Z'];
    expect(bookingBlockedUntil(absences, now)).toBeNull();
  });

  test('les absences de plus de 6 mois ne comptent pas', () => {
    const absences = [
      '2026-01-05T09:00:00Z', '2026-02-05T09:00:00Z', '2026-03-05T09:00:00Z',
      '2026-04-05T09:00:00Z', '2026-12-10T09:00:00Z', '2026-12-12T09:00:00Z',
    ];
    expect(bookingBlockedUntil(absences, now)).toBeNull();
  });
});