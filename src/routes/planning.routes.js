import { Router } from 'express';
import * as ctrl from '../controllers/planning.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validateQuery } from '../middlewares/validate.js';
import { planningQuery } from '../validators/planning.validators.js';

const router = Router();

router.get('/', authenticate, authorize('MEDECIN', 'SECRETAIRE'), validateQuery(planningQuery), ctrl.dayPlanning);

export default router;