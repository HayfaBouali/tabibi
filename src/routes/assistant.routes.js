import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { detectEmergency } from '../assistant/emergency.js';
import { chat } from '../controllers/assistant.controller.js';
import { authenticate, requireActiveUser } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { chatSchema } from '../validators/assistant.validators.js';

// Par UTILISATEUR (d'où sa place après authenticate).
const limiteParUtilisateur = rateLimit({
  windowMs: 60 * 1000,
  limit: 20, // express-rate-limit 7 ou 8 (en 6 : « max ») : À VÉRIFIER avec ta version
  keyGenerator: (req) => req.user.id,
  // Une urgence n'appelle pas le modèle : elle n'est jamais bloquée par cette limite.
  skip: (req) => typeof req.body?.message === 'string' && detectEmergency(req.body.message),
  message: { message: "Trop de messages : patientez une minute. En cas d'urgence, appelez le 190." },
});

const router = Router();
router.post('/chat', authenticate, requireActiveUser, limiteParUtilisateur, validate(chatSchema), chat);

export default router;