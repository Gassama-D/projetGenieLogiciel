import { randomUUID } from 'node:crypto';
import { db } from '../config/database.js';

// Un patient avec le groupe sanguin de son dossier médical.
const SELECT_PATIENT = `
  SELECT p.id, p.identifiant, p.nom, p.prenom,
         DATE_FORMAT(p.date_naissance, '%Y-%m-%d') AS date_naissance,
         p.sexe, p.telephone, p.adresse, p.created_at,
         d.id AS dossier_id, d.groupe_sanguin
  FROM patients p
  LEFT JOIN dossiers_medicaux d ON d.patient_id = p.id`;

// Crée une erreur portant un code HTTP, interprétée ensuite par le contrôleur.
function erreurHttp(status, message) {
  return Object.assign(new Error(message), { status });
}

// Ajoute une ligne au journal des opérations (sans données médicales personnelles).
async function journaliser(connexion, utilisateurId, operation) {
  await connexion.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [
    utilisateurId,
    operation,
  ]);
}

// Liste paginée, avec recherche sur nom, prénom, identifiant ou téléphone.
export async function listerPatients({ q, page, limite }) {
  const pageCourante = Math.max(1, Number(page) || 1);
  const taille = Math.min(100, Math.max(1, Number(limite) || 20));
  const params = [];
  let filtre = '';

  if (q && String(q).trim()) {
    const motif = `%${String(q).trim()}%`;
    filtre = 'WHERE p.nom LIKE ? OR p.prenom LIKE ? OR p.identifiant LIKE ? OR p.telephone LIKE ?';
    params.push(motif, motif, motif, motif);
  }

  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM patients p ${filtre}`, params);
  const [patients] = await db.query(
    `${SELECT_PATIENT} ${filtre} ORDER BY p.nom, p.prenom LIMIT ? OFFSET ?`,
    [...params, taille, (pageCourante - 1) * taille],
  );

  return { patients, pagination: { page: pageCourante, limite: taille, total } };
}

// Retourne un patient ou une erreur 404.
export async function obtenirPatient(id) {
  const [lignes] = await db.query(`${SELECT_PATIENT} WHERE p.id = ?`, [id]);
  if (lignes.length === 0) throw erreurHttp(404, 'Patient introuvable.');
  return lignes[0];
}

// Crée un patient, son identifiant unique (PAT-00001...) et son dossier médical (un seul par patient).
export async function creerPatient(donnees, utilisateurId = null) {
  const connexion = await db.getConnection();
  try {
    await connexion.beginTransaction();

    // Identifiant temporaire, remplacé dès que l'id auto-incrémenté est connu.
    const [resultat] = await connexion.query(
      `INSERT INTO patients (identifiant, nom, prenom, date_naissance, sexe, telephone, adresse)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        `TMP-${randomUUID()}`,
        donnees.nom,
        donnees.prenom,
        donnees.date_naissance ?? null,
        donnees.sexe ?? null,
        donnees.telephone ?? null,
        donnees.adresse ?? null,
      ],
    );

    const identifiant = `PAT-${String(resultat.insertId).padStart(4, '0')}`;
    await connexion.query('UPDATE patients SET identifiant = ? WHERE id = ?', [identifiant, resultat.insertId]);

    // Règle du MCD : chaque patient possède exactement un dossier médical.
    await connexion.query(
      'INSERT INTO dossiers_medicaux (patient_id, date_creation, groupe_sanguin) VALUES (?, CURDATE(), ?)',
      [resultat.insertId, donnees.groupe_sanguin ?? null],
    );
    await journaliser(connexion, utilisateurId, `Création du patient ${identifiant}`);

    await connexion.commit();
    return obtenirPatient(resultat.insertId);
  } catch (erreur) {
    await connexion.rollback();
    throw erreur;
  } finally {
    connexion.release();
  }
}

// Modifie uniquement les champs fournis (les noms de colonnes viennent du validateur).
export async function modifierPatient(id, donnees, utilisateurId = null) {
  const patient = await obtenirPatient(id);

  // Le groupe sanguin appartient au dossier médical, les autres champs au patient.
  const { groupe_sanguin: groupeSanguin, ...champsPatient } = donnees;
  const champs = Object.keys(champsPatient);

  const connexion = await db.getConnection();
  try {
    await connexion.beginTransaction();

    if (champs.length > 0) {
      const affectations = champs.map((champ) => `${champ} = ?`).join(', ');
      await connexion.query(`UPDATE patients SET ${affectations} WHERE id = ?`, [
        ...champs.map((champ) => champsPatient[champ]),
        id,
      ]);
    }
    if (groupeSanguin !== undefined) {
      await connexion.query(
        `INSERT INTO dossiers_medicaux (patient_id, date_creation, groupe_sanguin) VALUES (?, CURDATE(), ?)
         ON DUPLICATE KEY UPDATE groupe_sanguin = VALUES(groupe_sanguin)`,
        [id, groupeSanguin],
      );
    }

    await journaliser(connexion, utilisateurId, `Modification du patient ${patient.identifiant}`);
    await connexion.commit();
    return obtenirPatient(id);
  } catch (erreur) {
    await connexion.rollback();
    throw erreur;
  } finally {
    connexion.release();
  }
}