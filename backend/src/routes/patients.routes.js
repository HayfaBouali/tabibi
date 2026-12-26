import { Router } from 'express';
import * as ctrl from '../controllers/patient.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { relativeSchema } from '../validators/patient.validators.js';

const router = Router();

router.get('/relatives', authenticate, authorize('PATIENT'), ctrl.listRelatives);
router.post('/relatives', authenticate, authorize('PATIENT'), validate(relativeSchema), ctrl.addRelative);

export default router;