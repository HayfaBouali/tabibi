import * as service from '../services/appointment.service.js';

export const book = async (req, res) => {
  res.status(201).json(await service.book(req.user, req.body));
};

export const listMine = async (req, res) => {
  res.json(await service.listMine(req.user, req.validatedQuery.periode));
};

export const cancel = async (req, res) => {
  res.json(await service.cancel(req.user, req.params.id));
};

export const confirm = async (req, res) => {
  res.json(await service.confirm(req.user, req.params.id));
};

export const setAttendance = async (req, res) => {
  res.json(await service.setAttendance(req.user, req.params.id, req.body.statut));
};

export const reschedule = async (req, res) => {
  res.json(await service.reschedule(req.user, req.params.id, req.body.debut));
};