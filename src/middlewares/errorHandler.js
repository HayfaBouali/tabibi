import { AppError } from '../utils/AppError.js';

export function notFound(req, res, next) {
  next(new AppError(404, `Route introuvable : ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;
  let details = err.details;

  if (err.code === 11000) {
    status = 409;
    message = 'Une valeur identique existe déjà';
    details = Object.keys(err.keyValue || {});
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = 'Données invalides';
    details = Object.values(err.errors).map((e) => ({ champ: e.path, message: e.message }));
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Identifiant invalide';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'JSON invalide';
  }

  if (status >= 500) {
    console.error(err);
    message = 'Erreur interne du serveur';
    details = undefined;
  }

  res.status(status).json({ message, ...(details && { details }) });
}