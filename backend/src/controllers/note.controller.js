import * as service from '../services/note.service.js';

export const saveNote = async (req, res) => {
  res.json(await service.saveNote(req.user.id, req.params.id, req.body.contenu));
};

export const getNote = async (req, res) => {
  res.json(await service.getNote(req.user.id, req.params.id));
};