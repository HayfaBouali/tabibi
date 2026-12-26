import * as waitlist from '../services/waitlist.service.js';
import * as appointments from '../services/appointment.service.js';

export const join = async (req, res) => {
  res.status(201).json(await waitlist.join(req.user, req.body));
};

export const listMine = async (req, res) => {
  res.json(await waitlist.listMine(req.user));
};

export const accept = async (req, res) => {
  res.status(201).json(await appointments.acceptOffer(req.user, req.params.id));
};

export const leave = async (req, res) => {
  await waitlist.leave(req.user, req.params.id);
  res.status(204).end();
};