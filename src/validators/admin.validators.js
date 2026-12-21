import { z } from 'zod';

export const adminDoctorsQuery = z.object({
  valide: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const validationSchema = z.object({ valide: z.boolean() });
export const suspensionSchema = z.object({ actif: z.boolean() });