import { confirmPending, rejectPending } from '../services/pendingAction.service.js';

// req.user vient du token vérifié, jamais du corps de la requête.
export async function confirmAction(req, res) {
  res.json(await confirmPending(req.user, req.params.id));
}

export async function rejectAction(req, res) {
  res.json(await rejectPending(req.user, req.params.id));
}