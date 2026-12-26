import * as service from '../services/agenda.service.js';

export const getSchedule = async (req, res) => {
  res.json(await service.getSchedule(req.user.id));
};

export const replaceSchedule = async (req, res) => {
  res.json(await service.replaceSchedule(req.user.id, req.body.blocks));
};

export const listAbsences = async (req, res) => {
  res.json(await service.listAbsences(req.user.id));
};

export const createAbsence = async (req, res) => {
  res.status(201).json(await service.createAbsence(req.user.id, req.body));
};

export const deleteAbsence = async (req, res) => {
  await service.deleteAbsence(req.user.id, req.params.id);
  res.status(204).end();
};