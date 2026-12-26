import { runAssistantTurn } from '../services/assistant.service.js';
import { AppError } from '../utils/AppError.js';

// Géré ici, pas par errorHandler : il remplacerait les messages 502/503 par
// « Erreur interne » et journaliserait l'objet d'erreur (donc peut-être la conversation).
function erreurPublique(err) {
  if (err instanceof AppError) return { status: err.status, message: err.message };
  // Le nom et l'emplacement de l'erreur, sans son message (il peut citer la conversation).
  const lieux = err.stack?.split('\n').filter((l) => l.trim().startsWith('at ')).slice(0, 4);
  console.error(`[assistant] erreur interne : ${err.name}\n${lieux?.join('\n') ?? ''}`);
  return { status: 500, message: 'Erreur interne du serveur' };
}

export async function chat(req, res) {
  if (!req.headers.accept?.includes('text/event-stream')) {
    try {
      res.json(await runAssistantTurn(req.user, req.body));
    } catch (err) {
      const { status, message } = erreurPublique(err);
      res.status(status).json({ message });
    }
    return;
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    'X-Accel-Buffering': 'no',
  });
  const envoyer = (evenement, donnees) => res.write(`event: ${evenement}\ndata: ${JSON.stringify(donnees)}\n\n`);
  try {
    envoyer('final', await runAssistantTurn(req.user, req.body, envoyer));
  } catch (err) {
    envoyer('erreur', { message: erreurPublique(err).message });
  }
  res.end();
}