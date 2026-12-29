import { db } from '../config/database.js';
import { creneauDansLePasse } from '../validators/rendez-vous.validator.js';

// Requête de base : une consultation avec le nom du patient et du médecin.
const SELECT_CONSULTATION = `
  SELECT c.id, c.rendez_vous_id, c.patient_id, c.medecin_id, c.dossier_id, c.motif,
         c.observations, c.diagnostic, c.date_consultation,
         p.identifiant AS patient_identifiant, p.nom AS patient_nom, p.prenom AS patient_prenom,
         m.nom_complet AS medecin_nom
  FROM consultations c
  JOIN patients p ON p.id = c.patient_id
  JOIN personnel m ON m.id = c.medecin_id`;

// Crée une erreur portant un code HTTP, interprétée ensuite par le contrôleur.
function erreurHttp(status, message) {
  return Object.assign(new Error(message), { status });
}

// Portée d'accès déduite de la session : un médecin ne consulte que ses propres consultations.
function porteeDe(utilisateur = {}) {
  if (utilisateur.role !== 'Médecin') return {};
  if (!utilisateur.medecinId) throw erreurHttp(403, 'Votre compte médecin n’est pas encore rattaché au personnel.');
  return { medecinId: Number(utilisateur.medecinId) };
}

// Contrôle d'accès à l'objet : refuse une consultation d'un autre médecin.
function verifierAcces(consultation, portee) {
  if (portee.medecinId !== undefined && Number(consultation.medecin_id) !== portee.medecinId) {
    throw erreurHttp(403, 'Cette consultation ne fait pas partie de votre périmètre médical.');
  }
}

// Ajoute une ligne au journal des opérations.
// Le contenu médical (observations, diagnostic) n'y est jamais écrit.
async function journaliser(connexion, utilisateurId, operation) {
  await connexion.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [
    utilisateurId,
    operation,
  ]);
}

// Liste paginée, filtrable par patient et par médecin (historique d'un dossier).
// La portée issue de la session l'emporte sur les filtres demandés dans l'URL.
export async function listerConsultations(requete = {}, utilisateur = {}) {
  const { page, limite } = requete;
  const portee = porteeDe(utilisateur);
  const patientId = requete.patient_id;
  const medecinId = portee.medecinId ?? requete.medecin_id;
  const pageCourante = Math.max(1, Number(page) || 1);
  const taille = Math.min(100, Math.max(1, Number(limite) || 20));
  const conditions = [];
  const params = [];

  if (patientId) {
    conditions.push('c.patient_id = ?');
    params.push(Number(patientId));
  }
  if (medecinId) {
    conditions.push('c.medecin_id = ?');
    params.push(Number(medecinId));
  }
  const filtre = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM consultations c ${filtre}`, params);
  const [consultations] = await db.query(
    `${SELECT_CONSULTATION} ${filtre} ORDER BY c.date_consultation DESC LIMIT ? OFFSET ?`,
    [...params, taille, (pageCourante - 1) * taille],
  );

  return { consultations, pagination: { page: pageCourante, limite: taille, total } };
}

// Retourne une consultation (404 si elle n'existe pas, 403 si elle ne concerne pas l'utilisateur).
export async function obtenirConsultation(id, utilisateur = {}) {
  const [lignes] = await db.query(`${SELECT_CONSULTATION} WHERE c.id = ?`, [id]);
  if (lignes.length === 0) throw erreurHttp(404, 'Consultation introuvable.');
  verifierAcces(lignes[0], porteeDe(utilisateur));
  return lignes[0];
}

// Crée une consultation à partir d'un rendez-vous confirmé et déjà arrivé,
// puis passe ce rendez-vous à « Réalisé ».
export async function creerConsultation(donnees, utilisateurId = null, utilisateur = {}) {
  const portee = porteeDe(utilisateur);
  const [rendezVous] = await db.query(
    `SELECT id, patient_id, medecin_id, statut, motif,
            DATE_FORMAT(date_rendez_vous, '%Y-%m-%d') AS date_rendez_vous,
            TIME_FORMAT(heure, '%H:%i') AS heure
     FROM rendez_vous WHERE id = ?`,
    [donnees.rendez_vous_id],
  );
  if (rendezVous.length === 0) throw erreurHttp(404, 'Rendez-vous introuvable.');

  const rdv = rendezVous[0];
  // Un médecin ne peut faire que la consultation de ses propres rendez-vous.
  if (portee.medecinId !== undefined && Number(rdv.medecin_id) !== portee.medecinId) {
    throw erreurHttp(403, 'Vous ne pouvez pas créer une consultation pour un autre médecin.');
  }
  if (rdv.statut === 'Réalisé') throw erreurHttp(422, 'Ce rendez-vous a déjà donné lieu à une consultation.');
  if (rdv.statut !== 'Confirmé') {
    throw erreurHttp(422, "Une consultation ne peut être créée qu'à partir d'un rendez-vous confirmé.");
  }
  // Règle métier : on ne peut pas faire la consultation d'un rendez-vous qui n'a pas encore eu lieu.
  if (!creneauDansLePasse(rdv.date_rendez_vous, rdv.heure)) {
    throw erreurHttp(422, "Ce rendez-vous n'a pas encore eu lieu.");
  }

  const connexion = await db.getConnection();
  try {
    await connexion.beginTransaction();

    // La consultation est rangée dans le dossier médical du patient (créé s'il manque).
    await connexion.query(
      `INSERT INTO dossiers_medicaux (patient_id, date_creation) VALUES (?, CURDATE())
       ON DUPLICATE KEY UPDATE patient_id = patient_id`,
      [rdv.patient_id],
    );
    const [dossiers] = await connexion.query('SELECT id FROM dossiers_medicaux WHERE patient_id = ?', [
      rdv.patient_id,
    ]);

    const [resultat] = await connexion.query(
      `INSERT INTO consultations (rendez_vous_id, patient_id, medecin_id, dossier_id, motif, observations, diagnostic, date_consultation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        rdv.id,
        rdv.patient_id,
        rdv.medecin_id,
        dossiers[0].id,
        donnees.motif ?? rdv.motif ?? null,
        donnees.observations ?? null,
        donnees.diagnostic ?? null,
        `${rdv.date_rendez_vous} ${rdv.heure}:00`,
      ],
    );
    await connexion.query("UPDATE rendez_vous SET statut = 'Réalisé' WHERE id = ?", [rdv.id]);
    await journaliser(connexion, utilisateurId, `Création de la consultation n°${resultat.insertId}`);

    await connexion.commit();
    return obtenirConsultation(resultat.insertId);
  } catch (erreur) {
    await connexion.rollback();
    // La colonne rendez_vous_id est unique : un second enregistrement simultané est refusé.
    if (erreur.code === 'ER_DUP_ENTRY') {
      throw erreurHttp(422, 'Ce rendez-vous a déjà donné lieu à une consultation.');
    }
    throw erreur;
  } finally {
    connexion.release();
  }
}

// Modifie les observations et le diagnostic d'une consultation existante.
export async function modifierConsultation(id, donnees, utilisateurId = null, utilisateur = {}) {
  await obtenirConsultation(id, utilisateur);
  const champs = Object.keys(donnees);
  const affectations = champs.map((champ) => `${champ} = ?`).join(', ');

  const connexion = await db.getConnection();
  try {
    await connexion.beginTransaction();
    await connexion.query(`UPDATE consultations SET ${affectations} WHERE id = ?`, [
      ...champs.map((champ) => donnees[champ]),
      id,
    ]);
    await journaliser(connexion, utilisateurId, `Modification de la consultation n°${id}`);
    await connexion.commit();
    return obtenirConsultation(id);
  } catch (erreur) {
    await connexion.rollback();
    throw erreur;
  } finally {
    connexion.release();
  }
}
