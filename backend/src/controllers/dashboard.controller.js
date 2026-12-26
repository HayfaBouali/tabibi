import * as service from '../services/dashboard.service.js';

export const admin = async (req, res) => {
  res.json(await service.adminDashboard(req.validatedQuery));
};

export const doctor = async (req, res) => {
  res.json(await service.doctorDashboard(req.user.id, req.validatedQuery));
};
