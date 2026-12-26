import { z } from 'zod';

const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format AAAA-MM-JJ attendu')
  .refine((s) => new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), 'Date invalide');

export const dashboardQuery = z.object({
  from: dateStr.optional(),
  to: dateStr.optional(),
  ville: z.string().trim().min(1).max(60).optional(), // filtre ville (administrateur), insensible aux accents
});
