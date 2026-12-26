import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { expireOffers } from './services/waitlist.service.js';
import { envoyerRappels } from './services/reminder.service.js';
async function start() {
  await connectDB();
  app.listen(env.port, () => {
    console.log(`API Tabibi sur http://localhost:${env.port}`);
  });

  // Toutes les minutes : les offres de la liste d'attente non acceptées en 30 minutes expirent
  setInterval(() => {
    expireOffers().catch((err) => console.error("Liste d'attente :", err.message));
  }, 60 * 1000).unref();
    setInterval(() => {
    envoyerRappels().catch((err) => console.error('Rappels :', err.message));
  }, 60 * 1000).unref();
}

start().catch((err) => {
  console.error('Erreur au démarrage :', err);
  process.exit(1);
});