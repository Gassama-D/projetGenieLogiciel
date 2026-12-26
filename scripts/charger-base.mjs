// Charge schema.sql puis data_test.sql dans une base MySQL isolée (par défaut : clinique_test).
// Sert à valider le schéma sans toucher à la base de développement « clinique ».
//
// Usage, depuis le dossier backend (le fichier .env doit contenir la configuration MySQL) :
//   node ..\scripts\charger-base.mjs                      -> charge la base clinique_test (refuse si elle contient déjà des tables)
//   node ..\scripts\charger-base.mjs clinique_test --recreer   -> supprime puis recrée la base avant de charger
//   node ..\scripts\charger-base.mjs mon_autre_base       -> utilise un autre nom de base
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { env } from '../backend/src/config/env.js';

// mysql2 est installé dans backend/node_modules : on le charge depuis là.
const require = createRequire(new URL('../backend/package.json', import.meta.url));
const mysql = require('mysql2/promise');

if (process.env.NODE_ENV === 'production') {
  console.error('Refusé : ce script ne doit jamais être lancé en production.');
  process.exit(1);
}

const arguments_ = process.argv.slice(2);
const recreer = arguments_.includes('--recreer');
const nom = arguments_.find((argument) => !argument.startsWith('--')) ?? 'clinique_test';
if (!/^[A-Za-z0-9_]{1,64}$/.test(nom)) {
  console.error('Nom de base invalide : utilisez seulement des lettres, des chiffres et _.');
  process.exit(1);
}

// Les fichiers SQL créent et utilisent la base « clinique » : on remplace uniquement ces deux instructions.
function adapter(sql, fichier) {
  const adapte = sql
    .replace(/^CREATE DATABASE IF NOT EXISTS clinique\b/m, `CREATE DATABASE IF NOT EXISTS ${nom}`)
    .replace(/^USE clinique;/m, `USE ${nom};`);
  if (!adapte.includes(`USE ${nom};`)) throw new Error(`Instruction « USE clinique; » introuvable dans ${fichier}.`);
  return adapte;
}

const schema = adapter(readFileSync(new URL('../database/schema.sql', import.meta.url), 'utf8'), 'schema.sql');
const donnees = adapter(readFileSync(new URL('../database/data_test.sql', import.meta.url), 'utf8'), 'data_test.sql');

let connexion;
try {
  connexion = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    charset: 'UTF8MB4_UNICODE_CI',
    multipleStatements: true,
  });
} catch (erreur) {
  console.error(`Connexion impossible au serveur MySQL : ${erreur.message}`);
  console.error('Vérifiez que WampServer est démarré (icône verte) et le fichier backend\\.env (DB_USER, DB_PASSWORD).');
  process.exit(1);
}

try {
  const [[version]] = await connexion.query('SELECT VERSION() AS version');
  console.log(`Serveur : ${version.version}`);

  const [[{ n }]] = await connexion.query('SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = ?', [nom]);
  if (n > 0 && !recreer) {
    console.error(`La base « ${nom} » contient déjà ${n} tables. Relancez avec --recreer pour la supprimer et la recréer.`);
    process.exitCode = 1;
  } else {
    if (n > 0) {
      await connexion.query(`DROP DATABASE \`${nom}\``);
      console.log(`Base « ${nom} » supprimée.`);
    }
    await connexion.query(schema);
    console.log('schema.sql exécuté sans erreur.');
    await connexion.query(donnees);
    console.log('data_test.sql exécuté sans erreur.');

    const [[tables]] = await connexion.query('SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = ?', [nom]);
    const [[patients]] = await connexion.query(`SELECT COUNT(*) AS n FROM \`${nom}\`.patients`);
    console.log(`Base « ${nom} » prête : ${tables.n} tables, ${patients.n} patients de test.`);
    console.log(`Pour utiliser cette base avec le backend, mettez DB_NAME=${nom} dans backend\\.env.`);
  }
} finally {
  await connexion.end();
}
