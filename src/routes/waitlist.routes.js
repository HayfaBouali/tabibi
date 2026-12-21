import { Router } from 'express';
import * as ctrl from '../controllers/waitlist.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate, validateId } from '../middlewares/validate.js';
import { joinWaitlistSchema } from '../validators/waitlist.validators.js';

const router = Router();

router.post('/', authenticate, authorize('PATIENT', 'SECRETAIRE'), validate(joinWaitlistSchema), ctrl.join);
router.get('/mine', authenticate, authorize('PATIENT'), ctrl.listMine);
router.post('/:id/accept', authenticate, authorize('PATIENT'), validateId(), ctrl.accept);
router.delete('/:id', authenticate, authorize('PATIENT'), validateId(), ctrl.leave);

export default router;