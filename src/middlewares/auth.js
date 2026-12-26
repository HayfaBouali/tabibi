import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

// L'identité et le rôle viennent UNIQUEMENT du JWT vérifié, jamais de la requête.
export function authenticate(req, res, next) {
  const [schema, token] = (req.headers.authorization || '').split(' ');
  if (schema !== 'Bearer' || !token) return next(new AppError(401, 'Authentification requise'));

  let payload;
  try {
    payload = jwt.verify(token, env.jwtAccessSecret, { algorithms: ['HS256'] });
  } catch {
    return next(new AppError(401, 'Token invalide ou expiré'));
  }
  // Un jeton à portée limitée (scope 'mcp') n'ouvre JAMAIS l'API REST :
  // un assistant, même avec un terminal, ne peut pas confirmer lui-même.
  if (payload.scope !== undefined) return next(new AppError(401, 'Token invalide ou expiré'));

  req.user = { id: payload.sub, role: payload.role };
  return next();
}

export function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) return next(new AppError(403, 'Accès interdit pour votre rôle'));
    return next();
  };
}

// À placer après authenticate, sur les routes sensibles : le compte existe toujours,
// n'est pas suspendu et n'a pas changé de rôle depuis l'émission du token.
export async function requireActiveUser(req, res, next) {
  const user = await User.findById(req.user.id).select('role actif').lean();
  if (!user?.actif) throw new AppError(401, 'Compte introuvable ou suspendu.');
  if (user.role !== req.user.role) throw new AppError(401, 'Rôle modifié : reconnectez-vous.');
  next();
}