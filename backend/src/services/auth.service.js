import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { db } from '../config/database.js';
import { env } from '../config/env.js';
import { normaliserRole, rolePermissions } from '../middlewares/permissions.js';

const scrypt = promisify(crypto.scrypt);
const TOKEN_TTL_SECONDS = 60 * 60 * 8;

// Le formulaire public ne crée que des demandes Patient.
const ROLES_INSCRIPTION = new Set(['Patient']);
const ROLES_ADMIN = new Set([
  'Administrateur', 'Directeur général', 'Médecin', 'Personnel d’accueil',
  'Responsable de pharmacie', 'Personnel financier', 'Patient',
]);

// Le schéma SQL utilise une apostrophe droite pour ce rôle historique.
const NOM_ROLE_BASE = new Map([
  ['Personnel d’accueil', "Personnel d'accueil"],
]);

function erreur(status, message) {
  return Object.assign(new Error(message), { status });
}

function verifierIdentifiants(login, password) {
  if (!/^[a-zA-Z0-9._-]{3,100}$/.test(login)) {
    throw erreur(422, 'L’identifiant doit contenir entre 3 et 100 caractères valides.');
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) {
    throw erreur(422, 'Le mot de passe doit contenir au moins 8 caractères.');
  }
}

// Chiffre le mot de passe avec un sel unique ; aucun mot de passe en clair n'est stocké.
export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt}$${Buffer.from(derivedKey).toString('hex')}`;
}

// Compare le mot de passe saisi avec le hash stocké en temps constant.
export async function verifyPassword(password, storedHash) {
  const [, n, r, p, salt, expected] = String(storedHash || '').split('$');
  if (!n || !r || !p || !salt || !expected) return false;
  const actual = await scrypt(password, salt, expected.length / 2, { N: Number(n), r: Number(r), p: Number(p) });
  const expectedBuffer = Buffer.from(expected, 'hex');
  return expectedBuffer.length === actual.length && crypto.timingSafeEqual(expectedBuffer, actual);
}

function encoder(valeur) {
  return Buffer.from(JSON.stringify(valeur)).toString('base64url');
}

function decoder(valeur) {
  return JSON.parse(Buffer.from(valeur, 'base64url').toString('utf8'));
}

// Crée un jeton signé qui ne contient jamais de mot de passe.
export function createToken(user) {
  if (!env.authSecret) throw erreur(500, 'AUTH_SECRET doit être défini avant d’activer les sessions.');
  const header = encoder({ alg: 'HS256', typ: 'JWT' });
  const payload = encoder({
    sub: user.id,
    role: user.role,
    medecinId: user.medecinId ?? null,
    patientId: user.patientId ?? null,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  });
  const content = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', env.authSecret).update(content).digest('base64url');
  return `${content}.${signature}`;
}

// Vérifie la signature et l'expiration avant de faire confiance au jeton.
export function verifyToken(token) {
  if (!env.authSecret) return null;
  const [header, payload, signature] = String(token || '').split('.');
  if (!header || !payload || !signature) return null;
  const content = `${header}.${payload}`;
  const expected = crypto.createHmac('sha256', env.authSecret).update(content).digest('base64url');
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (actualBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(actualBuffer, expectedBuffer)) return null;
  try {
    const donnees = decoder(payload);
    if (!donnees.exp || donnees.exp <= Math.floor(Date.now() / 1000)) return null;
    return donnees;
  } catch {
    return null;
  }
}

async function chargerUtilisateur(id) {
  const [lignes] = await db.query(
    `SELECT u.id, u.nom_complet, u.login, u.actif,
            r.nom AS role, p.id AS medecin_id, pa.id AS patient_id
       FROM utilisateurs u
       JOIN utilisateur_roles ur ON ur.utilisateur_id = u.id
       JOIN roles r ON r.id = ur.role_id
       LEFT JOIN personnel p ON p.utilisateur_id = u.id AND p.fonction = 'Médecin'
       LEFT JOIN patients pa ON pa.utilisateur_id = u.id
      WHERE u.id = ?
      LIMIT 1`,
    [id],
  );
  return lignes[0] || null;
}

function exposerUtilisateur(ligne) {
  return {
    id: ligne.id,
    name: ligne.nom_complet,
    login: ligne.login,
    role: normaliserRole(ligne.role),
    medecinId: ligne.medecin_id ?? null,
    patientId: ligne.patient_id ?? null,
  };
}

async function creerCompte({ name, login, password, role, patient }, rolesAutorises) {
  const nomComplet = String(name || '').trim();
  const roleNormalise = normaliserRole(role);
  if (nomComplet.length < 2 || nomComplet.length > 150) throw erreur(422, 'Le nom complet est obligatoire.');
  verifierIdentifiants(login, password);
  if (!rolesAutorises.has(roleNormalise)) throw erreur(422, 'Ce profil doit être attribué par un administrateur.');

  const profilPatient = patient || {};
  const patientNom = String(profilPatient.nom || '').trim();
  const patientPrenom = String(profilPatient.prenom || '').trim();
  if (roleNormalise === 'Patient' && (!patientNom || !patientPrenom)) {
    throw erreur(422, 'Le nom et le prénom du patient sont obligatoires.');
  }
  const dateNaissance = profilPatient.date_naissance ? String(profilPatient.date_naissance) : null;
  if (dateNaissance && !/^\d{4}-\d{2}-\d{2}$/.test(dateNaissance)) throw erreur(422, 'La date de naissance est invalide.');
  const sexe = profilPatient.sexe ? String(profilPatient.sexe) : null;
  if (sexe && !['F', 'M', 'Autre'].includes(sexe)) throw erreur(422, 'Le sexe indiqué est invalide.');

  const connexion = await db.getConnection();
  try {
    await connexion.beginTransaction();
    const [roleRows] = await connexion.query('SELECT id FROM roles WHERE nom = ?', [NOM_ROLE_BASE.get(roleNormalise) || roleNormalise]);
    if (!roleRows[0]) throw erreur(500, 'Le rôle demandé n’existe pas dans la base.');
    const motDePasseHash = await hashPassword(password);
    const [resultat] = await connexion.query(
      'INSERT INTO utilisateurs (nom_complet, login, mot_de_passe_hash, actif) VALUES (?, ?, ?, FALSE)',
      [nomComplet, login.toLowerCase(), motDePasseHash],
    );
    await connexion.query('INSERT INTO utilisateur_roles (utilisateur_id, role_id) VALUES (?, ?)', [resultat.insertId, roleRows[0].id]);

    // Un médecin doit être identifiable par les routes médicales dès que son
    // compte est activé. La fiche minimale est créée ici, dans la même
    // transaction, afin d'éviter une liaison manuelle en base de données.
    if (roleNormalise === 'Médecin') {
      await connexion.query(
        'INSERT INTO personnel (utilisateur_id, nom_complet, fonction) VALUES (?, ?, ?)',
        [resultat.insertId, nomComplet, 'Médecin'],
      );
    }

    if (roleNormalise === 'Patient') {
      const [patientResultat] = await connexion.query(
        `INSERT INTO patients (identifiant, nom, prenom, date_naissance, sexe, telephone, adresse, utilisateur_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [`TMP-${resultat.insertId}`, patientNom, patientPrenom, dateNaissance, sexe, profilPatient.telephone || null, profilPatient.adresse || null, resultat.insertId],
      );
      const patientId = patientResultat.insertId;
      await connexion.query('UPDATE patients SET identifiant = ? WHERE id = ?', [`PAT-${String(patientId).padStart(4, '0')}`, patientId]);
      await connexion.query('INSERT INTO dossiers_medicaux (patient_id, date_creation) VALUES (?, CURDATE())', [patientId]);
    }

    await connexion.commit();
    return { id: resultat.insertId, login: login.toLowerCase(), role: roleNormalise, status: 'pending' };
  } catch (error) {
    await connexion.rollback();
    if (error.code === 'ER_DUP_ENTRY') throw erreur(409, 'Cet identifiant est déjà utilisé.');
    throw error;
  } finally {
    connexion.release();
  }
}

export function inscrire(donnees) {
  return creerCompte(donnees, ROLES_INSCRIPTION);
}

export function creerUtilisateurParAdministrateur(donnees) {
  return creerCompte(donnees, ROLES_ADMIN);
}

export async function connecter(login, password) {
  if (!login || !password) throw erreur(422, 'Identifiant et mot de passe sont obligatoires.');
  const valeurConnexion = String(login).trim();
  const valeurNormalisee = valeurConnexion.toLowerCase();
  const [lignes] = await db.query(
    `SELECT u.id, u.nom_complet, u.login, u.mot_de_passe_hash, u.actif,
            r.nom AS role, p.id AS medecin_id, pa.id AS patient_id
       FROM utilisateurs u
       JOIN utilisateur_roles ur ON ur.utilisateur_id = u.id
       JOIN roles r ON r.id = ur.role_id
       LEFT JOIN personnel p ON p.utilisateur_id = u.id AND p.fonction = 'Médecin'
       LEFT JOIN patients pa ON pa.utilisateur_id = u.id
      WHERE LOWER(u.login) = ? OR LOWER(TRIM(u.nom_complet)) = ?
      ORDER BY CASE WHEN LOWER(u.login) = ? THEN 0 ELSE 1 END, u.id
      LIMIT 2`,
    [valeurNormalisee, valeurNormalisee, valeurNormalisee],
  );
  const comptesUniques = [...new Map(lignes.map((ligne) => [ligne.id, ligne])).values()];
  const ligne = comptesUniques[0];
  if (comptesUniques.length > 1 && String(ligne.login).toLowerCase() !== valeurNormalisee) {
    throw erreur(422, 'Plusieurs comptes portent ce nom. Utilisez l’identifiant du compte.');
  }
  if (!ligne || !(await verifyPassword(password, ligne.mot_de_passe_hash))) throw erreur(401, 'Identifiant ou mot de passe incorrect.');
  if (!ligne.actif) throw erreur(403, 'Votre compte attend encore la validation de l’administrateur.');
  const user = exposerUtilisateur(ligne);
  return { user, token: createToken(user) };
}

export async function activerUtilisateur(id) {
  const [resultat] = await db.query('UPDATE utilisateurs SET actif = TRUE WHERE id = ?', [id]);
  if (!resultat.affectedRows) throw erreur(404, 'Utilisateur introuvable.');
  return { id: Number(id), actif: true };
}

// Retourne uniquement les informations nécessaires à l'administration des
// comptes : aucun hash de mot de passe ne quitte jamais le backend.
export async function listerUtilisateurs() {
  const [lignes] = await db.query(
    `SELECT u.id, u.nom_complet, u.login, u.actif, u.created_at,
            GROUP_CONCAT(r.nom ORDER BY r.nom SEPARATOR ', ') AS roles
       FROM utilisateurs u
       LEFT JOIN utilisateur_roles ur ON ur.utilisateur_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
      GROUP BY u.id, u.nom_complet, u.login, u.actif, u.created_at
      ORDER BY u.created_at DESC`,
  );
  return lignes.map((ligne) => ({
    id: ligne.id,
    name: ligne.nom_complet,
    login: ligne.login,
    roles: ligne.roles ? ligne.roles.split(', ') : [],
    status: ligne.actif ? 'Actif' : 'En attente',
    createdAt: ligne.created_at,
  }));
}

export { rolePermissions };
