import * as service from '../services/planning.service.js';

export const dayPlanning = async (req, res) => {
  res.json(await service.dayPlanning(req.user, req.validatedQuery));
};