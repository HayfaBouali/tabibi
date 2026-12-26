import { z } from 'zod';
import { email, motDePasse } from './auth.validators.js';

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');

export const searchDoctorsQuery = z.object({
  specialite: z.string().trim().min(1).optional(), // nom ou identifiant
  ville: z.string().trim().min(1).optional(),
  langue: z.string().trim().min(1).optional(),
  conventionne: bool.optional(),
  tarifMax: z.coerce.number().min(0).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Identifiant invalide');
const langues = z.array(z.string().trim().min(2).max(30)).min(1).max(8);

const cabinetInput = z.object({
  nom: z.string().trim().min(2).max(100),
  adresse: z.string().trim().min(3).max(200),
  ville: z.string().trim().min(2).max(60),
  longitude: z.number().min(-180).max(180),
  latitude: z.number().min(-90).max(90),
});

export const registerDoctorSchema = z
  .object({
    nom: z.string().trim().min(2, 'Nom trop court').max(100),
    email,
    motDePasse,
    telephone: z.string().trim().regex(/^(\+216)?\d{8}$/, 'Téléphone tunisien invalide').optional(),
    specialite: objectId,
    numeroOrdre: z.string().trim().min(3).max(30),
    tarif: z.number().min(0).max(1000),
    langues: langues.default(['français']),
    conventionne: z.boolean().default(false),
    cabinetId: objectId.optional(),
    cabinet: cabinetInput.optional(),
  })
  .refine((d) => Boolean(d.cabinetId) !== Boolean(d.cabinet), {
    message: 'Indiquez soit cabinetId, soit les informations du nouveau cabinet (pas les deux)',
    path: ['cabinet'],
  });

export const updateDoctorSchema = z
  .object({
    specialite: objectId.optional(),
    tarif: z.number().min(0).max(1000).optional(),
    langues: langues.optional(),
    conventionne: z.boolean().optional(),
    cabinetId: objectId.optional(),
    presentation: z.string().trim().max(1000, 'Présentation trop longue (1000 caractères maximum)').optional(),
    cabinet: cabinetInput.optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Aucun champ à modifier' })
  .refine((d) => !(d.cabinetId && d.cabinet), {
    message: 'Indiquez soit cabinetId, soit un nouveau cabinet (pas les deux)',
    path: ['cabinet'],
  });
  const dateStr = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format AAAA-MM-JJ attendu')
  .refine((s) => new Date(`${s}T00:00:00Z`).toISOString().startsWith(s), 'Date invalide');

export const slotsQuery = z.object({
  from: dateStr.optional(),
  to: dateStr.optional(),
});