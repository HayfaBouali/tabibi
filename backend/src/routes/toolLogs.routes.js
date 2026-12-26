import { Router } from 'express';
import { listToolLogs } from '../controllers/toolLog.controller.js';
import { authenticate, authorize, requireActiveUser } from '../middlewares/auth.js';

const router = Router();
router.get('/', authenticate, requireActiveUser, authorize('ADMIN'), listToolLogs);

export default router;