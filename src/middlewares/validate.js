import { AppError } from '../utils/AppError.js';

const format = (issues) =>
  issues.map((i) => ({ champ: i.path.join('.'), message: i.message }));

export const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return next(new AppError(400, 'Données invalides', format(result.error.issues)));
  }
  req.body = result.data;
  next();
};

export const validateQuery = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    return next(new AppError(400, 'Paramètres invalides', format(result.error.issues)));
  }
  req.validatedQuery = result.data;
  next();
};

export const validateId = (param = 'id') => (req, res, next) => {
  if (!/^[0-9a-fA-F]{24}$/.test(req.params[param])) {
    return next(new AppError(400, 'Identifiant invalide'));
  }
  next();
};