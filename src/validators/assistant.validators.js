import { z } from 'zod';

// strict : toute autre clé (messages, role, system...) est rejetée en 400.
export const chatSchema = z
  .object({
    message: z.string().trim().min(1, 'Message vide').max(1000, '1000 caractères maximum'),
    conversationId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Identifiant invalide').optional(),
  })
  .strict();