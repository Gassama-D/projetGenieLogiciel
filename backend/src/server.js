import { app } from './app.js';
import { env, validateAuthConfiguration } from './config/env.js';
import { initializeDatabaseIfEmpty } from './config/initialize-database.js';

async function startServer() {
  if (!validateAuthConfiguration()) {
    console.warn('Avertissement sécurité : AUTH_SECRET absent ou faible. Définissez une clé aléatoire avant toute mise en production.');
  }

  // Railway peut fournir une base MySQL neuve. L'import est idempotent et ne
  // s'exécute que si la table roles n'existe pas encore.
  await initializeDatabaseIfEmpty();

  // Le serveur démarre sur le port défini dans le fichier .env.
  app.listen(env.port, () => {
    console.log(`Clinique API disponible sur http://localhost:${env.port}`);
  });
}

startServer().catch((error) => {
  console.error('Impossible de démarrer l’API :', error);
  process.exit(1);
});
