import 'dotenv/config';

// Cette configuration centralise les variables d'environnement du backend.
export const env = {
  port: Number(process.env.PORT || 3000),
  // La clé de session doit être fournie par l'environnement et ne possède aucun défaut exploitable.
  authSecret: process.env.AUTH_SECRET || process.env.JWT_SECRET || null,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    name: process.env.DB_NAME || 'clinique',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    // Cette option reste désactivée par défaut et s'active seulement en local.
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
  },
};
