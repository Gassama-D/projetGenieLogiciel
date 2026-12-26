import { app } from './app.js';
import { env, validateAuthConfiguration } from './config/env.js';

if (!validateAuthConfiguration()) {
  console.warn('Avertissement sécurité : AUTH_SECRET absent ou faible. Définissez une clé aléatoire avant toute mise en production.');
}

// Le serveur démarre sur le port défini dans le fichier .env.
app.listen(env.port, () => {
  console.log(`Clinique API disponible sur http://localhost:${env.port}`);
});
