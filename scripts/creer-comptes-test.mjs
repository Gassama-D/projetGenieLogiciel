// Active les comptes de test de database/data_test.sql avec un VRAI mot de passe haché (scrypt, comme le backend),
// pour pouvoir se connecter avec un compte par rôle. À utiliser uniquement sur une base de développement.
//
// Usage, depuis la racine du projet (le fichier .env doit contenir la configuration de la base) :
//   node scripts/creer-comptes-test.mjs <mot_de_passe>      (8 caractères minimum, choisi par vous)
//
// Le mot de passe n'est jamais écrit dans un fichier : chacun choisit le sien.
import { db } from '../backend/src/config/database.js';
import { hashPassword } from '../backend/src/services/auth.service.js';

if (process.env.NODE_ENV === 'production') {
  console.error('Refusé : ce script ne doit jamais être lancé en production.');
  process.exit(1);
}

const motDePasse = process.argv[2];
if (!motDePasse || motDePasse.length < 8) {
  console.error('Usage : node scripts/creer-comptes-test.mjs <mot_de_passe_de_8_caracteres_minimum>');
  process.exit(1);
}

// Comptes déjà présents dans data_test.sql : on leur donne un vrai mot de passe et on les active.
const COMPTES = ['admin', 'dg', 'dr.diallo', 'dr.camara', 'accueil1', 'pharmacie1', 'finance1'];
const LOGIN_PATIENT = 'patient1';

try {
  for (const login of COMPTES) {
    const [resultat] = await db.query('UPDATE utilisateurs SET mot_de_passe_hash = ?, actif = TRUE WHERE login = ?', [
      await hashPassword(motDePasse),
      login,
    ]);
    console.log(`${login.padEnd(12)} ${resultat.affectedRows ? 'activé' : 'introuvable (data_test.sql chargé ?)'}`);
  }

  // Compte patient de test, lié à la fiche patient PAT-0001.
  const [roles] = await db.query("SELECT id FROM roles WHERE nom = 'Patient'");
  const [patients] = await db.query("SELECT id FROM patients WHERE identifiant = 'PAT-0001'");
  if (roles.length === 0 || patients.length === 0) {
    console.log(`${LOGIN_PATIENT.padEnd(12)} non créé (rôle Patient ou patient PAT-0001 introuvable)`);
  } else {
    const [existants] = await db.query('SELECT id FROM utilisateurs WHERE login = ?', [LOGIN_PATIENT]);
    let utilisateurId = existants[0]?.id;
    if (utilisateurId) {
      await db.query('UPDATE utilisateurs SET mot_de_passe_hash = ?, actif = TRUE WHERE id = ?', [
        await hashPassword(motDePasse),
        utilisateurId,
      ]);
    } else {
      const [cree] = await db.query(
        'INSERT INTO utilisateurs (nom_complet, login, mot_de_passe_hash, actif) VALUES (?, ?, ?, TRUE)',
        ['Patient test', LOGIN_PATIENT, await hashPassword(motDePasse)],
      );
      utilisateurId = cree.insertId;
      await db.query('INSERT INTO utilisateur_roles (utilisateur_id, role_id) VALUES (?, ?)', [utilisateurId, roles[0].id]);
    }
    await db.query('UPDATE patients SET utilisateur_id = ? WHERE id = ? AND (utilisateur_id IS NULL OR utilisateur_id = ?)', [
      utilisateurId,
      patients[0].id,
      utilisateurId,
    ]);
    console.log(`${LOGIN_PATIENT.padEnd(12)} activé (lié au patient PAT-0001)`);
  }
  console.log('\nTerminé : connectez-vous avec ces identifiants et le mot de passe choisi.');
} finally {
  await db.end();
}
