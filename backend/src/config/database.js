import mysql from 'mysql2/promise';
import { env } from './env.js';

// Cette connexion sera utilisée par les services backend après la création de la base.
export const db = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  database: env.db.name,
  user: env.db.user,
  password: env.db.password,
  // Vérifie le certificat MySQL avec la CA configurée (si le fournisseur en
  // utilise une privée), tout en conservant la validation TLS stricte.
  ...(env.db.ssl ? {
    ssl: {
      rejectUnauthorized: true,
      ...(env.db.sslCa ? { ca: env.db.sslCa } : {}),
    },
  } : {}),
  // Utilise l'option locale uniquement si elle est explicitement activée.
  allowPublicKeyRetrieval: env.db.allowPublicKeyRetrieval,
  waitForConnections: true,
  connectionLimit: 10,
});
