import { z } from 'zod';
import { tunisDateString } from '../utils/timezone.js';

export const relativeSchema = z.object({
  nom: z.string().trim().min(2, 'Nom trop court').max(100),
  dateNaissance: z.iso
    .date('Date invalide (AAAA-MM-JJ)')
    .refine((d) => d <= tunisDateString(new Date()), 'La date de naissance ne peut pas être dans le futur'),
});