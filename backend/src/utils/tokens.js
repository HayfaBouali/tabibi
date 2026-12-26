import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function signAccessToken(user) {
  return jwt.sign({ role: user.role }, env.jwtAccessSecret, {
    subject: String(user._id),
    expiresIn: env.jwtAccessExpires,
  });
}

// Jeton réservé au MCP : scope 'mcp' et durée courte. `authenticate` le refuse :
// un assistant, même avec un terminal, ne peut pas confirmer lui-même.
export function signMcpToken(user, ttl = '5m') {
  return jwt.sign({ role: user.role, scope: 'mcp' }, env.jwtAccessSecret, {
    subject: String(user._id ?? user.id), // document Mongoose ou req.user
    expiresIn: ttl,
    algorithm: 'HS256',
  });
}

export function signRefreshToken(user) {
  // jti : deux refresh tokens ne sont jamais identiques.
  return jwt.sign({ jti: crypto.randomUUID() }, env.jwtRefreshSecret, {
    subject: String(user._id),
    expiresIn: env.jwtRefreshExpires,
  });
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, env.jwtRefreshSecret, { algorithms: ['HS256'] });
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}