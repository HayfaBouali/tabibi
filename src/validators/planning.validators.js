import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Identifiant invalide');

const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format AAAA-MM-JJ attendu')
  .refine((s) => new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), 'Date invalide');

export const planningQuery = z.object({
  jour: dateStr.optional(),     // par défaut : aujourd'hui (jour de Tunis)
  medecin: objectId.optional(), // obligatoire pour une secrétaire
});