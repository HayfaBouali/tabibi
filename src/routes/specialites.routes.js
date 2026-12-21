import { Router } from 'express';
import * as ctrl from '../controllers/specialite.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate, validateId } from '../middlewares/validate.js';
import { createSpecialiteSchema, updateSpecialiteSchema } from '../validators/specialite.validators.js';

const router = Router();

router.get('/', ctrl.list);
router.post('/', authenticate, authorize('ADMIN'), validate(createSpecialiteSchema), ctrl.create);
router.put('/:id', authenticate, authorize('ADMIN'), validateId(), validate(updateSpecialiteSchema), ctrl.update);
router.delete('/:id', authenticate, authorize('ADMIN'), validateId(), ctrl.remove);

export default router;