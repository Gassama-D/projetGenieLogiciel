import { app } from './app.js';
import { env } from './config/env.js';

// Le serveur démarre sur le port défini dans le fichier .env.
app.listen(env.port, () => {
  console.log(`Clinique API disponible sur http://localhost:${env.port}`);
});
