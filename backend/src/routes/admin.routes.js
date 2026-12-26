import { Router } from 'express';
import * as ctrl from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate, validateQuery, validateId } from '../middlewares/validate.js';
import { adminDoctorsQuery, validationSchema, suspensionSchema } from '../validators/admin.validators.js';

const router = Router();

router.use(authenticate, authorize('ADMIN')); // tout ce fichier est réservé à l'administrateur

router.get('/doctors', validateQuery(adminDoctorsQuery), ctrl.listDoctors);
router.patch('/doctors/:id/validation', validateId(), validate(validationSchema), ctrl.setValidation);
router.patch('/users/:id/suspension', validateId(), validate(suspensionSchema), ctrl.setSuspension);

export default router;