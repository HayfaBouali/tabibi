import { z } from 'zod';

const nom = z.string().trim().min(2, 'Nom trop court').max(80);
const description = z.string().trim().max(300);

export const createSpecialiteSchema = z.object({
  nom,
  description: description.optional(),
});

export const updateSpecialiteSchema = z
  .object({ nom: nom.optional(), description: description.optional() })
  .refine((o) => Object.keys(o).length > 0, { message: 'Aucun champ à modifier' });