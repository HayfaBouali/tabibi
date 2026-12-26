// Identité MCP : JWT vérifié (HS256) ET utilisateur existant et actif en base.
// Deux jetons sont acceptés ici : le jeton MCP (scope 'mcp') et le token d'accès normal.
// L'inverse est faux : `authenticate` (API REST) refuse le jeton MCP, donc
// un assistant, même avec un terminal, ne peut pas confirmer lui-même.
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

export async function resolveContext(token) {
  if (!token) throw new AppError(401, "Authentification requise : token d'accès absent.");

  let payload;
  try {
    payload = jwt.verify(token, env.jwtAccessSecret, { algorithms: ['HS256'] });
  } catch {
    throw new AppError(401, "Token d'accès invalide ou expiré.");
  }
  if (payload.scope !== undefined && payload.scope !== 'mcp') {
    throw new AppError(401, "Token d'accès invalide.");
  }
  if (!/^[a-f0-9]{24}$/i.test(payload.sub ?? '')) {
    throw new AppError(401, "Token d'accès invalide.");
  }

  const user = await User.findById(payload.sub).select('role actif').lean();
  if (!user?.actif) throw new AppError(401, 'Compte introuvable ou suspendu.');
  if (user.role !== payload.role) throw new AppError(401, 'Rôle modifié : reconnectez-vous.');

  return { id: String(user._id), role: user.role };
}

export function extraireBearer(entete = '') {
  const [schema, token] = entete.split(' ');
  return schema?.toLowerCase() === 'bearer' && token ? token : undefined;
}