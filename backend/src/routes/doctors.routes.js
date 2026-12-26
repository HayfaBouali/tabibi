import { Router } from 'express';
import * as ctrl from '../controllers/doctor.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate, validateQuery, validateId } from '../middlewares/validate.js';
import {
  searchDoctorsQuery, registerDoctorSchema, updateDoctorSchema, slotsQuery,
} from '../validators/doctor.validators.js';

const router = Router();

router.get('/', validateQuery(searchDoctorsQuery), ctrl.search);
router.post('/register', validate(registerDoctorSchema), ctrl.registerDoctor);

router.get('/me', authenticate, authorize('MEDECIN'), ctrl.getMe);
router.put('/me', authenticate, authorize('MEDECIN'), validate(updateDoctorSchema), ctrl.updateMe);

router.get('/:id', validateId(), ctrl.getById);
router.get('/:id/slots', validateId(), validateQuery(slotsQuery), ctrl.getSlots);

export default router;