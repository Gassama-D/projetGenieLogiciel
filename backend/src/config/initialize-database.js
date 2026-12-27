import { createConnection } from 'mysql2/promise';
import { env } from './env.js';

const RAW_DATABASE_URL = 'https://raw.githubusercontent.com/Gassama-D/projetGenieLogiciel/main/database/';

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
    multipleStatements: true,
  });

  try {
    const [tables] = await connection.query("SHOW TABLES LIKE 'roles'");
    if (tables.length > 0) {
      console.log('Base de données déjà initialisée.');
      return;
    }

    for (const file of ['schema.sql', 'data_test.sql']) {
      const response = await fetch(`${RAW_DATABASE_URL}${file}`);
      if (!response.ok) {
        throw new Error(`Impossible de télécharger ${file} (HTTP ${response.status}).`);
      }
      await connection.query(await response.text());
      console.log(`${file} importé.`);
    }

    console.log('Base de données initialisée avec succès.');
  } finally {
    await connection.end();
  }
}
