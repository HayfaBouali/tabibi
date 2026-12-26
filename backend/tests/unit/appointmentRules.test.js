import { describe, test, expect } from '@jest/globals';
import { transitionError, patientCanModify } from '../../src/services/appointmentRules.js';

const now = new Date('2026-12-21T10:00:00Z');
const future = new Date('2026-12-22T10:00:00Z');
const past = new Date('2026-12-21T08:00:00Z');

describe('cycle de vie du rendez-vous', () => {
  test('RESERVE -> CONFIRME avant la consultation : permis', () => {
    expect(transitionError('RESERVE', 'CONFIRME', future, now)).toBeNull();
  });

  test('annulation par le cabinet avant la consultation : permise', () => {
    expect(transitionError('CONFIRME', 'ANNULE_CABINET', future, now)).toBeNull();
  });

  test('marquer venu avant la consultation : refusé', () => {
    expect(transitionError('CONFIRME', 'HONORE', future, now)).toMatch(/pas encore eu lieu/);
  });

  test('marquer venu ou absent après le début : permis', () => {
    expect(transitionError('CONFIRME', 'HONORE', past, now)).toBeNull();
    expect(transitionError('RESERVE', 'ABSENT', past, now)).toBeNull();
  });

  test('annuler un rendez-vous déjà commencé : refusé', () => {
    expect(transitionError('RESERVE', 'ANNULE_PATIENT', past, now)).toMatch(/déjà commencé/);
  });

  test('les états finaux ne changent plus', () => {
    expect(transitionError('HONORE', 'ANNULE_PATIENT', future, now)).toMatch(/impossible/);
    expect(transitionError('ANNULE_PATIENT', 'CONFIRME', future, now)).toMatch(/impossible/);
  });

  test("un patient peut modifier jusqu'à 12 h avant, pas après", () => {
    expect(patientCanModify(new Date('2026-12-21T22:00:00Z'), now)).toBe(true);   // 12 h pile
    expect(patientCanModify(new Date('2026-12-21T21:59:00Z'), now)).toBe(false);  // 11 h 59
  });
});