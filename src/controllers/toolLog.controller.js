import { z } from 'zod';
import * as toolLogService from '../services/toolLog.service.js';
import { AppError } from '../utils/AppError.js';

const filtres = z.object({
  outil: z.string().max(60).optional(),
  resultat: z.enum(['OK', 'REFUSE', 'ERREUR']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export async function listToolLogs(req, res) {
  const analyse = filtres.safeParse(req.query);
  if (!analyse.success) {
    throw new AppError(400, 'Paramètres invalides.', z.flattenError(analyse.error).fieldErrors);
  }
  res.json(await toolLogService.lister(analyse.data));
}