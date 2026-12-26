import * as service from '../services/admin.service.js';

export const listDoctors = async (req, res) => {
  res.json(await service.listDoctors(req.validatedQuery));
};

export const setValidation = async (req, res) => {
  res.json(await service.setValidation(req.params.id, req.body.valide));
};

export const setSuspension = async (req, res) => {
  res.json(await service.setSuspension(req.params.id, req.body.actif, req.user.id));
};