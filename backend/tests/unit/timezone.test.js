import { describe, test, expect } from '@jest/globals';
import { tunisToUtc, tunisDateString, weekdayOf, addDays } from '../../src/utils/timezone.js';

describe('timezone Africa/Tunis', () => {
  test('09:00 à Tunis en hiver = 08:00 UTC', () => {
    expect(tunisToUtc('2026-12-21', '09:00').toISOString()).toBe('2026-12-21T08:00:00.000Z');
  });

  test('minuit à Tunis = 23:00 UTC la veille', () => {
    expect(tunisToUtc('2026-12-21').toISOString()).toBe('2026-12-20T23:00:00.000Z');
  });

  test("la Tunisie est en UTC+1 toute l'année (pas d'heure d'été)", () => {
    expect(tunisToUtc('2026-07-15', '10:00').toISOString()).toBe('2026-07-15T09:00:00.000Z');
  });

  test('23:30 UTC est déjà le lendemain à Tunis', () => {
    expect(tunisDateString(new Date('2026-12-20T23:30:00Z'))).toBe('2026-12-21');
  });

  test('jour de la semaine (0 = dimanche)', () => {
    expect(weekdayOf('2026-12-20')).toBe(0);
    expect(weekdayOf('2026-12-21')).toBe(1);
  });

  test('addDays traverse les fins de mois et d\'année', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-02-27', 2)).toBe('2027-03-01');
  });
});