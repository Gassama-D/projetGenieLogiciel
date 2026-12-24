import { db } from '../config/database.js';
import { creneauDansLePasse } from '../validators/rendez-vous.validator.js';

// Requête de base : un rendez-vous avec le nom du patient et du médecin.
const SELECT_RDV = `
  SELECT r.id, r.patient_id, r.medecin_id, r.motif,
         DATE_FORMAT(r.date_rendez_vous, '%Y-%m-%d') AS date_rendez_vous,
         TIME_FORMAT(r.heure, '%H:%i') AS heure,
         r.statut, r.motif_annulation, r.annule_par,
         p.identifiant AS patient_identifiant, p.nom AS patient_nom, p.prenom AS patient_prenom,
         m.nom_complet AS medecin_nom
  FROM rendez_vous r
  JOIN patients p ON p.id = r.patient_id
  JOIN personnel m ON m.id = r.medecin_id`;

// Crée une erreur portant un code HTTP, interprétée ensuite par le contrôleur.
function erreurHttp(status, message) {
  return Object.assign(new Error(message), { status });
}

// Les rôles patient et médecin sont limités à leur propre périmètre.
// Cette vérification est faite côté serveur, même si le frontend masque déjà
// les lignes auxquelles un utilisateur ne devrait pas accéder.
function verifierPerimetre(rendezVous, utilisateur = {}) {
  const role = utilisateur.role;
  if (role === 'Patient') {
    if (!utilisateur.patientId || Number(rendezVous.patient_id) !== Number(utilisateur.patientId)) {
      throw erreurHttp(403, 'Ce rendez-vous ne fait pas partie de votre dossier.');
    }
  }
  if (role === 'Médecin') {
    if (!utilisateur.medecinId || Number(rendezVous.medecin_id) !== Number(utilisateur.medecinId)) {
      throw erreurHttp(403, 'Ce rendez-vous ne fait pas partie de votre planning.');
    }
  }
}

// Ajoute une ligne au journal des opérations (sans données médicales).
async function journaliser(utilisateurId, operation) {
  await db.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [
    utilisateurId,
    operation,
  ]);
}

// Le patient doit exister.
async function verifierPatient(patientId) {
  const [lignes] = await db.query('SELECT id FROM patients WHERE id = ?', [patientId]);
  if (lignes.length === 0) throw erreurHttp(404, 'Patient introuvable.');
}

// Le médecin doit exister dans le personnel et avoir la fonction « Médecin ».
async function verifierMedecin(medecinId) {
  const [lignes] = await db.query("SELECT id FROM personnel WHERE id = ? AND fonction = 'Médecin'", [medecinId]);
  if (lignes.length === 0) throw erreurHttp(404, 'Médecin introuvable.');
}

// Règle métier : un médecin ne peut pas avoir deux rendez-vous non annulés au même moment.
async function verifierDisponibilite(medecinId, date, heure, ignorerId = 0) {
  const [lignes] = await db.query(
    `SELECT id FROM rendez_vous
     WHERE medecin_id = ? AND date_rendez_vous = ? AND heure = ? AND statut <> 'Annulé' AND id <> ?`,
    [medecinId, date, heure, ignorerId],
  );
  if (lignes.length > 0) throw erreurHttp(422, 'Ce médecin a déjà un rendez-vous à cette date et à cette heure.');
}

// Liste paginée, filtrable par patient, médecin, date et statut.
export async function listerRendezVous({ patient_id: patientId, medecin_id: medecinId, date, statut, page, limite }, utilisateur = {}) {
  const pageCourante = Math.max(1, Number(page) || 1);
  const taille = Math.min(100, Math.max(1, Number(limite) || 20));
  const conditions = [];
  const params = [];

  if (utilisateur.role === 'Patient') {
    if (!utilisateur.patientId) throw erreurHttp(403, 'Votre compte patient n’est pas encore rattaché à un dossier.');
    patientId = utilisateur.patientId;
  }
  if (utilisateur.role === 'Médecin') {
    if (!utilisateur.medecinId) throw erreurHttp(403, 'Votre compte médecin n’est pas encore rattaché au personnel.');
    medecinId = utilisateur.medecinId;
  }

  if (patientId) {
    conditions.push('r.patient_id = ?');
    params.push(Number(patientId));
  }
  if (medecinId) {
    conditions.push('r.medecin_id = ?');
    params.push(Number(medecinId));
  }
  if (date) {
    conditions.push('r.date_rendez_vous = ?');
    params.push(String(date));
  }
  if (statut) {
    conditions.push('r.statut = ?');
    params.push(String(statut));
  }
  const filtre = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM rendez_vous r ${filtre}`, params);
  const [rendezVous] = await db.query(
    `${SELECT_RDV} ${filtre} ORDER BY r.date_rendez_vous, r.heure LIMIT ? OFFSET ?`,
    [...params, taille, (pageCourante - 1) * taille],
  );

  return { rendezVous, pagination: { page: pageCourante, limite: taille, total } };
}

// Retourne un rendez-vous ou une erreur 404.
export async function obtenirRendezVous(id, utilisateur = {}) {
  const [lignes] = await db.query(`${SELECT_RDV} WHERE r.id = ?`, [id]);
  if (lignes.length === 0) throw erreurHttp(404, 'Rendez-vous introuvable.');
  verifierPerimetre(lignes[0], utilisateur);
  return lignes[0];
}

// Crée un rendez-vous (statut « Demandé » par défaut) après toutes les vérifications.
export async function creerRendezVous(donnees, utilisateurId = null, utilisateur = {}) {
  const donneesSecurisees = { ...donnees };
  if (utilisateur.role === 'Patient') {
    if (!utilisateur.patientId) throw erreurHttp(403, 'Votre compte patient n’est pas encore rattaché à un dossier.');
    donneesSecurisees.patient_id = utilisateur.patientId;
  }
  if (creneauDansLePasse(donneesSecurisees.date_rendez_vous, donneesSecurisees.heure)) {
    throw erreurHttp(422, 'Le créneau choisi est déjà passé.');
  }
  await verifierPatient(donneesSecurisees.patient_id);
  await verifierMedecin(donneesSecurisees.medecin_id);
  await verifierDisponibilite(donneesSecurisees.medecin_id, donneesSecurisees.date_rendez_vous, donneesSecurisees.heure);

  const [resultat] = await db.query(
    'INSERT INTO rendez_vous (patient_id, medecin_id, date_rendez_vous, heure, motif) VALUES (?, ?, ?, ?, ?)',
    [donneesSecurisees.patient_id, donneesSecurisees.medecin_id, donneesSecurisees.date_rendez_vous, donneesSecurisees.heure, donneesSecurisees.motif ?? null],
  );
  await journaliser(utilisateurId, `Création du rendez-vous n°${resultat.insertId}`);
  return obtenirRendezVous(resultat.insertId, utilisateur);
}

// Modifie le médecin, la date ou l'heure d'un rendez-vous encore actif.
export async function modifierRendezVous(id, donnees, utilisateurId = null, utilisateur = {}) {
  const actuel = await obtenirRendezVous(id, utilisateur);
  if (!['Demandé', 'Confirmé'].includes(actuel.statut)) {
    throw erreurHttp(422, 'Seul un rendez-vous demandé ou confirmé peut être modifié.');
  }

  const medecinId = donnees.medecin_id ?? actuel.medecin_id;
  const date = donnees.date_rendez_vous ?? actuel.date_rendez_vous;
  const heure = donnees.heure ?? actuel.heure;
  const motif = donnees.motif !== undefined ? donnees.motif : actuel.motif;

  if (creneauDansLePasse(date, heure)) throw erreurHttp(422, 'Le créneau choisi est déjà passé.');
  if (donnees.medecin_id) await verifierMedecin(medecinId);
  await verifierDisponibilite(medecinId, date, heure, id);

  await db.query('UPDATE rendez_vous SET medecin_id = ?, date_rendez_vous = ?, heure = ?, motif = ? WHERE id = ?', [
    medecinId,
    date,
    heure,
    motif,
    id,
  ]);
  await journaliser(utilisateurId, `Modification du rendez-vous n°${id}`);
  return obtenirRendezVous(id, utilisateur);
}

// Passe un rendez-vous de « Demandé » à « Confirmé ».
export async function confirmerRendezVous(id, utilisateurId = null, utilisateur = {}) {
  const actuel = await obtenirRendezVous(id, utilisateur);
  if (actuel.statut !== 'Demandé') {
    throw erreurHttp(422, 'Seul un rendez-vous demandé peut être confirmé.');
  }
  await db.query("UPDATE rendez_vous SET statut = 'Confirmé' WHERE id = ?", [id]);
  await journaliser(utilisateurId, `Confirmation du rendez-vous n°${id}`);
  return obtenirRendezVous(id, utilisateur);
}

// Annule un rendez-vous : il n'est jamais supprimé, son motif et son auteur sont conservés.
export async function annulerRendezVous(id, motif, utilisateurId = null, utilisateur = {}) {
  const actuel = await obtenirRendezVous(id, utilisateur);
  if (['Annulé', 'Réalisé'].includes(actuel.statut)) {
    throw erreurHttp(422, `Un rendez-vous ${actuel.statut.toLowerCase()} ne peut pas être annulé.`);
  }
    await db.query("UPDATE rendez_vous SET statut = 'Annulé', date_annulation = NOW(), motif_annulation = ?, annule_par = ? WHERE id = ?", [
    motif,
    utilisateurId,
    id,
  ]);
  await journaliser(utilisateurId, `Annulation du rendez-vous n°${id}`);
  return obtenirRendezVous(id, utilisateur);
}
