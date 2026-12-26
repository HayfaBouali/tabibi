import { Router } from 'express';
import * as ctrl from '../controllers/dashboard.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validateQuery } from '../middlewares/validate.js';
import { dashboardQuery } from '../validators/dashboard.validators.js';

const router = Router();

router.get('/admin', authenticate, authorize('ADMIN'), validateQuery(dashboardQuery), ctrl.admin);
router.get('/me', authenticate, authorize('MEDECIN'), validateQuery(dashboardQuery), ctrl.doctor);

export default router;
