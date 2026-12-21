import { z } from 'zod';

export const saveNoteSchema = z.object({
  contenu: z.string().trim().min(1, 'La note est vide').max(5000, '5000 caractères maximum'),
});