import * as service from '../services/doctor.service.js';
import * as availability from '../services/availability.service.js';
export const search = async (req, res) => {
  res.json(await service.search(req.validatedQuery));
};

export const getById = async (req, res) => {
  res.json(await service.getById(req.params.id));
};
export const registerDoctor = async (req, res) => {
  res.status(201).json(await service.registerDoctor(req.body));
};

export const getMe = async (req, res) => {
  res.json(await service.getOwnProfile(req.user.id));
};

export const updateMe = async (req, res) => {
  res.json(await service.updateOwnProfile(req.user.id, req.body));

};
export const getSlots = async (req, res) => {
  res.json(await availability.getAvailableSlots(req.params.id, req.validatedQuery));
};