import dotenv from 'dotenv';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Charge toujours la configuration du backend, même lorsque les scripts sont
// lancés depuis la racine du projet ou depuis un autre dossier.
const backendDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
dotenv.config({ path: resolve(backendDirectory, '.env') });

const databaseSslCaPath = process.env.DB_SSL_CA_PATH;
const databaseSslCa = databaseSslCaPath ? readFileSync(databaseSslCaPath, 'utf8') : null;

// Cette configuration centralise les variables d'environnement du backend.
export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  // La clé de session doit être fournie par l'environnement et ne possède aucun défaut exploitable.
  authSecret: process.env.AUTH_SECRET || process.env.JWT_SECRET || null,
  corsOrigins: String(process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean),
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    // Le schéma officiel crée la base `clinique`. En production, on ignore
    // le nom générique éventuellement fourni par le service MySQL hébergé.
    name: process.env.NODE_ENV === 'production' ? 'clinique' : (process.env.DB_NAME || 'clinique'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    // TLS est activé explicitement pour les connexions à une base hébergée.
    ssl: process.env.DB_SSL === 'true',
    // CA privée optionnelle pour les services MySQL qui présentent un
    // certificat auto-signé (ex. Railway MySQL public TCP proxy).
    sslCa: databaseSslCa,
    // Cette option reste désactivée par défaut et s'active seulement en local.
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
  },
};

// En production, une clé d'exemple ou une clé JWT historique ne doit jamais
// permettre de démarrer l'API : elle rendrait les sessions falsifiables.
export function validateAuthConfiguration({ strict = process.env.NODE_ENV === 'production' } = {}) {
  const secret = process.env.AUTH_SECRET;
  const valide = typeof secret === 'string'
    && secret.length >= 32
    && !/remplacer|changer_cette_valeur|demo|example/i.test(secret);

  if (!valide && strict) {
    throw new Error('AUTH_SECRET doit contenir au moins 32 caractères aléatoires avant le démarrage en production.');
  }
  return valide;
}
