import { Router } from 'express';
import * as ctrl from '../controllers/appointment.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate, validateQuery, validateId } from '../middlewares/validate.js';
import {
  bookAppointmentSchema, mineQuery, attendanceSchema, rescheduleSchema,
} from '../validators/appointment.validators.js';

const router = Router();

router.post('/', authenticate, authorize('PATIENT', 'SECRETAIRE'), validate(bookAppointmentSchema), ctrl.book);
router.get('/mine', authenticate, authorize('PATIENT'), validateQuery(mineQuery), ctrl.listMine);

router.patch('/:id/cancel', authenticate, authorize('PATIENT', 'SECRETAIRE', 'MEDECIN'), validateId(), ctrl.cancel);
router.patch('/:id/confirm', authenticate, authorize('PATIENT'), validateId(), ctrl.confirm);
router.patch('/:id/attendance', authenticate, authorize('MEDECIN'), validateId(), validate(attendanceSchema), ctrl.setAttendance);
router.post('/:id/reschedule', authenticate, authorize('PATIENT', 'SECRETAIRE'), validateId(), validate(rescheduleSchema), ctrl.reschedule);

export default router;