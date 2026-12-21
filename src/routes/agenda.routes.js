import { Router } from 'express';
import * as ctrl from '../controllers/agenda.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate, validateId } from '../middlewares/validate.js';
import { scheduleSchema, absenceSchema } from '../validators/agenda.validators.js';

const router = Router();
const doctorOnly = [authenticate, authorize('MEDECIN')];

router.get('/schedule', doctorOnly, ctrl.getSchedule);
router.put('/schedule', doctorOnly, validate(scheduleSchema), ctrl.replaceSchedule);

router.get('/absences', doctorOnly, ctrl.listAbsences);
router.post('/absences', doctorOnly, validate(absenceSchema), ctrl.createAbsence);
router.delete('/absences/:id', doctorOnly, validateId(), ctrl.deleteAbsence);

export default router;