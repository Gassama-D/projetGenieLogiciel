import express from 'express';
import cors from 'cors';
import { router } from './routes/index.js';
import { attachDevelopmentIdentity } from './middlewares/authentication.js';
import { env } from './config/env.js';

export const app = express();

// En développement, seuls les serveurs locaux sont acceptés par défaut.
// En production, la liste CORS_ORIGINS doit être explicitement fournie.
const originAutorisee = (origin) => {
  if (!origin) return true; // appels serveur-à-serveur et outils CLI
  if (env.corsOrigins.includes(origin)) return true;
  // En développement, autoriser le réseau privé facilite les tests d'équipe.
  // Cette ouverture reste désactivée automatiquement en production.
  const hoteLocal = /^(localhost|127\.0\.0\.1)$/;
  const hotePrive = /^(10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})$/;
  try {
    const url = new URL(origin);
    return env.nodeEnv !== 'production'
      && /^(http|https):$/.test(url.protocol)
      && (hoteLocal.test(url.hostname) || hotePrive.test(url.hostname));
  } catch {
    return false;
  }
};

// Ces middlewares préparent l'API pour le frontend.
app.use(cors({ origin(origin, callback) {
  if (originAutorisee(origin)) return callback(null, true);
  return callback(new Error('Origine CORS non autorisée.'));
} }));
app.use(express.json());
app.use('/api', attachDevelopmentIdentity);
app.use('/api', router);
