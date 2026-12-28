import { createConnection } from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { env } from './env.js';

const DATABASE_DIRECTORY = resolve(process.cwd(), 'database');

/**
 * Initialise une base Railway vide une seule fois.
 *
 * Le test de présence de la table `roles` rend l'opération idempotente :
 * un redémarrage normal de l'API ne rejoue jamais les INSERT de data_test.sql.
 * L'initialisation reste limitée à la production pour ne pas modifier une
 * base de développement utilisée par un membre de l'équipe.
 */
export async function initializeDatabaseIfEmpty() {
  if (env.nodeEnv !== 'production') return;

  const connection = await createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    // L'initialiseur ouvre sa propre connexion avant le pool de l'API.
    // Elle doit utiliser le même TLS vérifié que les connexions normales.
    ...(env.db.ssl ? {
      ssl: {
        rejectUnauthorized: true,
        ...(env.db.sslCa ? { ca: env.db.sslCa } : {}),
      },
    } : {}),
    multipleStatements: true,
  });

  try {
    // Sélectionne explicitement la base du projet avant de vérifier son état.
    // Certains services MySQL fournissent une base par défaut nommée `railway`.
    await connection.query("CREATE DATABASE IF NOT EXISTS clinique CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    await connection.query('USE clinique');
    const [tables] = await connection.query("SHOW TABLES LIKE 'roles'");
    if (tables.length > 0) {
      console.log('Base de données déjà initialisée.');
      return;
    }

    for (const file of ['schema.sql', 'data_test.sql']) {
      // Les scripts sont copiés dans l'image Docker. L'import ne dépend donc
      // pas d'un accès réseau sortant au dépôt GitHub au démarrage.
      await connection.query(await readFile(resolve(DATABASE_DIRECTORY, file), 'utf8'));
      console.log(`${file} importé.`);
    }

    console.log('Base de données initialisée avec succès.');
  } finally {
    await connection.end();
  }
}
