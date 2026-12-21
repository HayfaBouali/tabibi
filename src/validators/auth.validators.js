import { z } from 'zod';

export const email = z.string().trim().toLowerCase().pipe(z.email('Email invalide'));
export const motDePasse = z.string().min(8, '8 caractères minimum').max(72, '72 caractères maximum');
export const registerSchema = z.object({
  nom: z.string().trim().min(2, 'Nom trop court').max(100),
  email,
  motDePasse,
  telephone: z.string().trim().regex(/^(\+216)?\d{8}$/, 'Téléphone tunisien invalide').optional(),
  dateNaissance: z.coerce.date().optional(),
});

export const loginSchema = z.object({
  email,
  motDePasse: z.string().min(1, 'Mot de passe requis'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'refreshToken requis'),
});