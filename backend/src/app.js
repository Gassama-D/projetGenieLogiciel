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
  return env.nodeEnv !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
};

// Ces middlewares préparent l'API pour le frontend.
app.use(cors({ origin(origin, callback) {
  if (originAutorisee(origin)) return callback(null, true);
  return callback(new Error('Origine CORS non autorisée.'));
} }));
app.use(express.json());
app.use('/api', attachDevelopmentIdentity);
app.use('/api', router);
