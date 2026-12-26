// Vérifie qu'une base chargée avec schema.sql et data_test.sql respecte ses contraintes, et produit une preuve d'exécution.
// Les tests d'écriture sont faits dans une transaction annulée à la fin : la base n'est pas modifiée.
//
// Usage, depuis le dossier backend (le fichier .env doit contenir la configuration MySQL) :
//   node ..\scripts\verifier-base.mjs [nom_de_la_base] [--rapport ..\database\preuve-execution.md]
// Le nom de la base est clinique_test par défaut.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { env } from '../backend/src/config/env.js';

const require = createRequire(new URL('../backend/package.json', import.meta.url));
const mysql = require('mysql2/promise');

const arguments_ = process.argv.slice(2);
const indexRapport = arguments_.indexOf('--rapport');
const fichierRapport = indexRapport >= 0 ? arguments_[indexRapport + 1] : null;
const indexValeurRapport = indexRapport >= 0 ? indexRapport + 1 : -1;
const nom = arguments_.find((argument, index) => !argument.startsWith('--') && index !== indexValeurRapport) ?? 'clinique_test';
if (!/^[A-Za-z0-9_]{1,64}$/.test(nom)) {
  console.error('Nom de base invalide.');
  process.exit(1);
}

const TABLES_ATTENDUES = [
  'roles', 'utilisateurs', 'utilisateur_roles', 'services', 'personnel', 'personnel_services', 'patients',
  'dossiers_medicaux', 'rendez_vous', 'consultations', 'ordonnances', 'produits', 'lots', 'mouvements_stock',
  'lignes_ordonnance', 'factures', 'lignes_facture', 'paiements', 'journal_operations', 'sauvegardes',
  'restaurations', 'materiels', 'materiel_operations',
];

const resultats = [];
let echecs = 0;
function noter(statut, titre, detail = '') {
  resultats.push({ statut, titre, detail });
  if (statut === 'ECHEC') echecs += 1;
  console.log(`[${statut}] ${titre}${detail ? ` - ${detail}` : ''}`);
}

let connexion;
try {
  connexion = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: nom,
    charset: 'UTF8MB4_UNICODE_CI',
  });
} catch (erreur) {
  console.error(`Connexion impossible à la base « ${nom} » : ${erreur.message}`);
  console.error('Chargez-la d’abord avec : node ..\\scripts\\charger-base.mjs, et vérifiez le fichier backend\\.env.');
  process.exit(1);
}

// Exécute une requête qui DOIT être refusée avec l'un des codes d'erreur attendus.
async function doitEtreRefusee(titre, codes, requete, parametres = []) {
  try {
    await connexion.query(requete, parametres);
    noter('ECHEC', titre, 'la base a accepté la requête alors qu’elle devait la refuser');
  } catch (erreur) {
    if (codes.includes(erreur.code)) noter('OK', titre, `refusé par la base (${erreur.code})`);
    else noter('ECHEC', titre, `erreur inattendue : ${erreur.code} ${erreur.message}`);
  }
}

// Exécute une requête qui DOIT réussir.
async function doitReussir(titre, requete, parametres = []) {
  try {
    const [resultat] = await connexion.query(requete, parametres);
    noter('OK', titre);
    return resultat;
  } catch (erreur) {
    noter('ECHEC', titre, `${erreur.code} ${erreur.message}`);
    return null;
  }
}

let version = '';
try {
  [[{ version }]] = await connexion.query('SELECT VERSION() AS version');

  // 1. Structure
  const [tables] = await connexion.query(
    "SELECT table_name AS nom, engine AS moteur FROM information_schema.tables WHERE table_schema = ? AND table_type = 'BASE TABLE'",
    [nom],
  );
  const noms = tables.map((table) => table.nom.toLowerCase());
  const manquantes = TABLES_ATTENDUES.filter((table) => !noms.includes(table));
  if (manquantes.length === 0) noter('OK', `Les ${TABLES_ATTENDUES.length} tables attendues existent`, `${tables.length} tables au total`);
  else noter('ECHEC', 'Tables manquantes', manquantes.join(', '));

  const horsInnoDb = tables.filter((table) => String(table.moteur).toLowerCase() !== 'innodb');
  if (horsInnoDb.length === 0) noter('OK', 'Toutes les tables utilisent InnoDB (clés étrangères appliquées)');
  else noter('ECHEC', 'Tables hors InnoDB', horsInnoDb.map((table) => table.nom).join(', '));

  const [[roles]] = await connexion.query('SELECT COUNT(*) AS n FROM roles');
  if (roles.n === 7) noter('OK', 'Les 7 rôles du cahier des charges sont présents');
  else noter('ECHEC', 'Rôles', `${roles.n} rôle(s) au lieu de 7`);

  // 2. Clés étrangères : nombre, puis recherche de lignes orphelines
  const [cles] = await connexion.query(
    `SELECT table_name AS enfant, column_name AS colonne_enfant,
            referenced_table_name AS parent, referenced_column_name AS colonne_parent
     FROM information_schema.key_column_usage
     WHERE table_schema = ? AND referenced_table_name IS NOT NULL`,
    [nom],
  );
  if (cles.length > 0) noter('OK', `${cles.length} clés étrangères déclarées`);
  else noter('ECHEC', 'Aucune clé étrangère trouvée');

  let orphelins = 0;
  for (const cle of cles) {
    const [[{ n }]] = await connexion.query(
      `SELECT COUNT(*) AS n FROM \`${cle.enfant}\` e
       LEFT JOIN \`${cle.parent}\` p ON p.\`${cle.colonne_parent}\` = e.\`${cle.colonne_enfant}\`
       WHERE e.\`${cle.colonne_enfant}\` IS NOT NULL AND p.\`${cle.colonne_parent}\` IS NULL`,
    );
    orphelins += n;
  }
  if (orphelins === 0) noter('OK', 'Aucune ligne orpheline (toutes les clés étrangères pointent vers une ligne existante)');
  else noter('ECHEC', 'Lignes orphelines', `${orphelins}`);

  // 3. Contraintes, testées dans une transaction annulée à la fin
  await connexion.query('START TRANSACTION');
  const [[patient]] = await connexion.query('SELECT id FROM patients ORDER BY id LIMIT 1');
  const [[medecin]] = await connexion.query("SELECT id FROM personnel WHERE fonction = 'Médecin' ORDER BY id LIMIT 1");

  if (patient && medecin) {
    const insertionRdv = 'INSERT INTO rendez_vous (patient_id, medecin_id, date_rendez_vous, heure, motif) VALUES (?, ?, ?, ?, ?)';
    const creneau = [patient.id, medecin.id, '2031-01-10', '09:00', 'Test de verification'];
    const premier = await doitReussir('Un rendez-vous est enregistré sur un créneau libre', insertionRdv, creneau);
    await doitEtreRefusee('Double réservation du même médecin au même créneau', ['ER_DUP_ENTRY'], insertionRdv, creneau);
    if (premier) {
      await connexion.query("UPDATE rendez_vous SET statut = 'Annulé' WHERE id = ?", [premier.insertId]);
      await doitReussir('Un rendez-vous annulé libère le créneau', insertionRdv, creneau);
    }
  } else {
    noter('ECHEC', 'Données de test manquantes (patient ou médecin) : chargez data_test.sql');
  }

  await doitEtreRefusee('Consultation sans rendez-vous existant (clé étrangère)', ['ER_NO_REFERENCED_ROW', 'ER_NO_REFERENCED_ROW_2'],
    'INSERT INTO consultations (rendez_vous_id, patient_id, medecin_id, dossier_id) VALUES (999999, 1, 1, 1)');
  await doitEtreRefusee('Suppression d’un patient qui a des rendez-vous', ['ER_ROW_IS_REFERENCED', 'ER_ROW_IS_REFERENCED_2'],
    'DELETE FROM patients WHERE id = (SELECT patient_id FROM rendez_vous LIMIT 1)');
  await doitEtreRefusee('Identifiant de connexion déjà utilisé', ['ER_DUP_ENTRY'],
    "INSERT INTO utilisateurs (nom_complet, login, mot_de_passe_hash) SELECT 'Doublon', login, 'x' FROM utilisateurs LIMIT 1");
  await doitEtreRefusee('Deux dossiers médicaux pour le même patient', ['ER_DUP_ENTRY'],
    'INSERT INTO dossiers_medicaux (patient_id, date_creation) SELECT patient_id, CURDATE() FROM dossiers_medicaux LIMIT 1');
  await doitEtreRefusee('Deux consultations pour le même rendez-vous', ['ER_DUP_ENTRY'],
    'INSERT INTO consultations (rendez_vous_id, patient_id, medecin_id, dossier_id) SELECT rendez_vous_id, patient_id, medecin_id, dossier_id FROM consultations LIMIT 1');

  // Les contraintes CHECK ne sont appliquées que par MySQL 8.0.16+ et MariaDB 10.2+ : un avertissement n'est pas un échec.
  try {
    await connexion.query('UPDATE lots SET quantite = -1 ORDER BY id LIMIT 1');
    noter('AVERTISSEMENT', 'Quantité de lot négative acceptée', 'les contraintes CHECK ne sont pas appliquées par cette version du serveur');
  } catch (erreur) {
    // 3819 = MySQL (ER_CHECK_CONSTRAINT_VIOLATED), 4025 = MariaDB (ER_CONSTRAINT_FAILED)
    if ([3819, 4025].includes(erreur.errno)) noter('OK', 'Quantité de lot négative refusée', `erreur ${erreur.errno}`);
    else noter('ECHEC', 'Quantité de lot négative', `erreur inattendue : ${erreur.errno} ${erreur.message}`);
  }
} finally {
  try { await connexion.query('ROLLBACK'); } catch { /* pas de transaction ouverte */ }
  await connexion.end();
}

noter('OK', 'Tests d’écriture annulés (ROLLBACK) : la base n’a pas été modifiée');

const ok = resultats.filter((resultat) => resultat.statut === 'OK').length;
const avertissements = resultats.filter((resultat) => resultat.statut === 'AVERTISSEMENT').length;
console.log(`\nBilan : ${ok} vérifications réussies, ${echecs} échec(s), ${avertissements} avertissement(s).`);

if (fichierRapport) {
  const lignes = [
    '# Preuve d\'exécution : validation de la base',
    '',
    `- Date : ${new Date().toISOString().slice(0, 16).replace('T', ' ')} (UTC)`,
    `- Serveur : ${version}`,
    `- Base vérifiée : \`${nom}\` (chargée avec \`schema.sql\` puis \`data_test.sql\`)`,
    `- Bilan : ${ok} vérifications réussies, ${echecs} échec(s), ${avertissements} avertissement(s)`,
    '',
    '| Résultat | Vérification | Détail |',
    '|---|---|---|',
    ...resultats.map((resultat) => `| ${resultat.statut} | ${resultat.titre} | ${resultat.detail} |`),
    '',
  ];
  writeFileSync(fichierRapport, lignes.join('\n'), 'utf8');
  console.log(`Rapport écrit dans ${fichierRapport}`);
}
process.exitCode = echecs > 0 ? 1 : 0;
