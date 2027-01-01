import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { router } from './routes/index.js';
import { attachDevelopmentIdentity } from './middlewares/authentication.js';
import { env } from './config/env.js';

export const app = express();

// Render termine TLS devant Express et transmet l’adresse cliente via un proxy.
// En production, faire confiance à un seul proxy permet au limiteur login
// d’utiliser l’IP cliente au lieu de partager un compteur pour tout le proxy.
if (env.nodeEnv === 'production') app.set('trust proxy', 1);

// Le déploiement Railway sert également l'interface statique. Cela fournit
// un lien unique de recette/livraison lorsque Netlify est indisponible.
const backendDirectory = dirname(fileURLToPath(import.meta.url));
const frontendCandidates = [
  resolve(backendDirectory, '../../frontend'), // lancement local depuis backend/src
  resolve(backendDirectory, '../frontend'), // image Railway (/app/src + /app/frontend)
];
const frontendDirectory = frontendCandidates.find((directory) => existsSync(directory)) || frontendCandidates[0];
app.use(express.static(frontendDirectory, { index: false }));
app.get('/', (_request, response) => response.sendFile(resolve(frontendDirectory, 'public/index.html')));
app.get('/runtime-config.js', (_request, response) => response.sendFile(resolve(frontendDirectory, 'public/runtime-config.js')));

// En développement, seuls les serveurs locaux sont acceptés par défaut.
// En production, la liste CORS_ORIGINS doit être explicitement fournie.
export const originAutorisee = (origin) => {
  if (!origin) return true; // appels serveur-à-serveur et outils CLI
  // Les deux domaines Netlify officiels restent autorisés même si une
  // ancienne variable CORS_ORIGINS est encore présente sur Railway.
  const originesProjet = new Set([
    ...env.corsOrigins,
    'https://clinique-docteur-toure.netlify.app',
    'https://projetgenielogiciel-77hr.netlify.app',
    // Le service Render sert à la fois l'interface et l'API. Le navigateur
    // envoie tout de même Origin sur les POST same-origin : l'origine publique
    // doit donc figurer dans l'allowlist CORS.
    'https://clinique-toure-recette.onrender.com',
  ]);
  if (originesProjet.has(origin)) return true;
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
app.use((error, _request, response, next) => {
  if (error?.message === 'Origine CORS non autorisée.') {
    return response.status(403).json({ message: 'Origine non autorisée.' });
  }
  return next(error);
});
app.use(express.json());
app.use('/api', attachDevelopmentIdentity);
app.use('/api', router);
