import * as service from '../services/patient.service.js';

export const listRelatives = async (req, res) => {
  res.json(await service.listRelatives(req.user.id));
};

export const addRelative = async (req, res) => {
  res.status(201).json(await service.addRelative(req.user.id, req.body));
};