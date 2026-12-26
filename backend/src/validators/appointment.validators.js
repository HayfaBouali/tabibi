import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Identifiant invalide');

export const bookAppointmentSchema = z.object({
  medecin: objectId,
  debut: z.coerce.date({ error: 'Date invalide (format ISO attendu, ex. 2026-12-22T08:00:00Z)' }),
  patient: objectId.optional(),
  motif: z.string().trim().max(200).optional(),
});

export const mineQuery = z.object({
  periode: z.enum(['a_venir', 'passes', 'tous']).default('a_venir'),
});

export const attendanceSchema = z.object({
  statut: z.enum(['HONORE', 'ABSENT']),
});

export const rescheduleSchema = z.object({
  debut: z.coerce.date({ error: 'Date invalide (format ISO attendu, ex. 2026-12-22T08:00:00Z)' }),
});