import { Router } from 'express';
import * as ctrl from '../controllers/note.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { validate, validateId } from '../middlewares/validate.js';
import { saveNoteSchema } from '../validators/note.validators.js';

const router = Router();

// Les notes de consultation sont réservées au médecin : ni patient, ni secrétaire, ni administrateur
router.put('/:id/note', authenticate, authorize('MEDECIN'), validateId(), validate(saveNoteSchema), ctrl.saveNote);
router.get('/:id/note', authenticate, authorize('MEDECIN'), validateId(), ctrl.getNote);

export default router;