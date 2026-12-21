import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';

export const signAccessToken = (user) =>
  jwt.sign({ role: user.role }, env.jwtAccessSecret, {
    subject: String(user._id),
    expiresIn: env.jwtAccessExpires,
  });

// jti = identifiant unique, pour que deux refresh tokens ne soient jamais identiques
export const signRefreshToken = (user) =>
  jwt.sign({ jti: crypto.randomUUID() }, env.jwtRefreshSecret, {
    subject: String(user._id),
    expiresIn: env.jwtRefreshExpires,
  });

export const verifyRefreshToken = (token) =>
  jwt.verify(token, env.jwtRefreshSecret, { algorithms: ['HS256'] });

export const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');