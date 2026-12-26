import { Router } from 'express';
import { confirmAction, rejectAction } from '../controllers/pendingAction.controller.js';
import { authenticate, requireActiveUser } from '../middlewares/auth.js';

// Confirmation humaine : authenticate refuse le jeton MCP, seul le token d'accès normal passe.
const router = Router();
router.post('/:id/confirm', authenticate, requireActiveUser, confirmAction);
router.post('/:id/reject', authenticate, requireActiveUser, rejectAction);

export default router;