import { db } from '../config/database.js';
import { creneauDansLePasse } from '../validators/rendez-vous.validator.js';

// Requête de base : un rendez-vous avec le nom du patient et du médecin.
const SELECT_RDV = `
  SELECT r.id, r.patient_id, r.medecin_id, r.motif,
         DATE_FORMAT(r.date_rendez_vous, '%Y-%m-%d') AS date_rendez_vous,
         TIME_FORMAT(r.heure, '%H:%i') AS heure,
         r.statut, r.motif_annulation, r.annule_par,
         DATE_FORMAT(r.date_annulation, '%Y-%m-%d %H:%i:%s') AS date_annulation,
         r.role_annulation, r.rendez_vous_remplace_id,
         p.identifiant AS patient_identifiant, p.nom AS patient_nom, p.prenom AS patient_prenom,
         m.nom_complet AS medecin_nom
  FROM rendez_vous r
  JOIN patients p ON p.id = r.patient_id
  JOIN personnel m ON m.id = r.medecin_id`;

// Crée une erreur portant un code HTTP, interprétée ensuite par le contrôleur.
function erreurHttp(status, message) {
  return Object.assign(new Error(message), { status });
}

// Portée d'accès déduite de la session : un patient ne voit que ses rendez-vous,
// un médecin que ceux de son planning. Les autres profils autorisés ne sont pas restreints.
// Cette vérification est faite côté serveur, même si le frontend masque déjà les lignes.
function porteeDe(utilisateur = {}) {
  if (utilisateur.role === 'Patient') {
    if (!utilisateur.patientId) throw erreurHttp(403, 'Votre compte patient n’est pas encore rattaché à un dossier.');
    return { patientId: Number(utilisateur.patientId) };
  }
  if (utilisateur.role === 'Médecin') {
    if (!utilisateur.medecinId) throw erreurHttp(403, 'Votre compte médecin n’est pas encore rattaché au personnel.');
    return { medecinId: Number(utilisateur.medecinId) };
  }
  return {};
}

// Contrôle d'accès à l'objet : refuse un rendez-vous qui ne concerne pas l'utilisateur.
function verifierAcces(rdv, portee) {
  if (portee.medecinId !== undefined && Number(rdv.medecin_id) !== portee.medecinId) {
    throw erreurHttp(403, 'Ce rendez-vous ne fait pas partie de votre planning.');
  }
  if (portee.patientId !== undefined && Number(rdv.patient_id) !== portee.patientId) {
    throw erreurHttp(403, 'Ce rendez-vous ne fait pas partie de votre dossier.');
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

// Règles de disponibilité : deux rendez-vous du même médecin doivent être espacés
// d'au moins 30 minutes le même jour.
async function verifierDisponibilite(medecinId, date, heure, ignorerId = 0) {
  // La comparaison en secondes traite aussi les heures reçues sous forme HH:mm.
  const [lignes] = await db.query(
    `SELECT id FROM rendez_vous
     WHERE medecin_id = ? AND date_rendez_vous = ?
       AND ABS(TIME_TO_SEC(heure) - TIME_TO_SEC(?)) < 1800
       AND statut <> 'Annulé' AND id <> ?`,
    [medecinId, date, heure, ignorerId],
  );
  if (lignes.length > 0) throw erreurHttp(422, 'Ce médecin est occupé à cette heure.');

  // Une place annulée par un médecin n'est plus réservable, par quiconque.
  // Une place annulée par la réception ou par le patient reste libre.
  const [bloquees] = await db.query(
    `SELECT id FROM rendez_vous
     WHERE medecin_id = ? AND date_rendez_vous = ?
       AND ABS(TIME_TO_SEC(heure) - TIME_TO_SEC(?)) < 1800
       AND statut = 'Annulé' AND role_annulation = 'Médecin' AND id <> ?`,
    [medecinId, date, heure, ignorerId],
  );
  if (bloquees.length > 0) {
    throw erreurHttp(422, "Cette place a été annulée par le médecin et n'est plus réservable.");
  }
}

// Reprogrammation : le rendez-vous remplacé doit être annulé, du même patient, et jamais déjà remplacé.
async function verifierRemplacement(donnees) {
  const [lignes] = await db.query('SELECT id, patient_id, statut FROM rendez_vous WHERE id = ?', [
    donnees.rendez_vous_remplace_id,
  ]);
  if (lignes.length === 0) throw erreurHttp(404, 'Rendez-vous à remplacer introuvable.');

  const ancien = lignes[0];
  if (ancien.statut !== 'Annulé') throw erreurHttp(422, 'Seul un rendez-vous annulé peut être reprogrammé.');
  if (Number(ancien.patient_id) !== Number(donnees.patient_id)) {
    throw erreurHttp(422, 'Le rendez-vous de remplacement doit concerner le même patient.');
  }
  const [dejaRemplace] = await db.query('SELECT id FROM rendez_vous WHERE rendez_vous_remplace_id = ?', [ancien.id]);
  if (dejaRemplace.length > 0) throw erreurHttp(422, 'Ce rendez-vous a déjà été reprogrammé.');
}

// Liste paginée, filtrable par patient, médecin, date et statut.
// La portée issue de la session l'emporte sur les filtres demandés dans l'URL.
export async function listerRendezVous(requete = {}, utilisateur = {}) {
  const { date, statut, page, limite } = requete;
  const portee = porteeDe(utilisateur);
  const patientId = portee.patientId ?? requete.patient_id;
  const medecinId = portee.medecinId ?? requete.medecin_id;
  const pageCourante = Math.max(1, Number(page) || 1);
  const taille = Math.min(100, Math.max(1, Number(limite) || 20));
  const conditions = [];
  const params = [];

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

// Retourne un rendez-vous (404 s'il n'existe pas, 403 s'il ne concerne pas l'utilisateur).
export async function obtenirRendezVous(id, utilisateur = {}) {
  const [lignes] = await db.query(`${SELECT_RDV} WHERE r.id = ?`, [id]);
  if (lignes.length === 0) throw erreurHttp(404, 'Rendez-vous introuvable.');
  verifierAcces(lignes[0], porteeDe(utilisateur));
  return lignes[0];
}

// Crée un rendez-vous (statut « Demandé » par défaut) après toutes les vérifications.
export async function creerRendezVous(donnees, utilisateurId = null, utilisateur = {}) {
  const portee = porteeDe(utilisateur);
  const demande = { ...donnees };
  // Un patient ne peut réserver que pour lui-même : son dossier remplace tout patient_id envoyé.
  if (portee.patientId !== undefined) demande.patient_id = portee.patientId;
  // Un médecin ne crée un rendez-vous que dans son propre planning.
  if (portee.medecinId !== undefined && Number(demande.medecin_id) !== portee.medecinId) {
    throw erreurHttp(403, 'Vous ne pouvez créer un rendez-vous que dans votre propre planning.');
  }

  if (creneauDansLePasse(demande.date_rendez_vous, demande.heure)) {
    throw erreurHttp(422, 'Le créneau choisi est déjà passé.');
  }
  await verifierPatient(demande.patient_id);
  await verifierMedecin(demande.medecin_id);
  if (demande.rendez_vous_remplace_id) await verifierRemplacement(demande);
  await verifierDisponibilite(demande.medecin_id, demande.date_rendez_vous, demande.heure);

  let resultat;
  try {
    [resultat] = await db.query(
      `INSERT INTO rendez_vous (patient_id, medecin_id, date_rendez_vous, heure, motif, rendez_vous_remplace_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        demande.patient_id,
        demande.medecin_id,
        demande.date_rendez_vous,
        demande.heure,
        demande.motif ?? null,
        demande.rendez_vous_remplace_id ?? null,
      ],
    );
  } catch (erreur) {
    // La base bloque aussi les doublons (erreur MySQL 1062) si deux demandes arrivent en même temps.
    if (erreur.code === 'ER_DUP_ENTRY') {
      if (String(erreur.message).includes('rendez_vous_remplace_id')) {
        throw erreurHttp(422, 'Ce rendez-vous a déjà été reprogrammé.');
      }
      throw erreurHttp(422, 'Ce médecin est occupé à cette heure.');
    }
    throw erreur;
  }
  await journaliser(utilisateurId, `Création du rendez-vous n°${resultat.insertId}`);
  return obtenirRendezVous(resultat.insertId);
}

// Modifie le médecin, la date, l'heure ou le motif d'un rendez-vous encore actif.
export async function modifierRendezVous(id, donnees, utilisateurId = null, utilisateur = {}) {
  const portee = porteeDe(utilisateur);
  const actuel = await obtenirRendezVous(id, utilisateur);
  if (!['Demandé', 'Confirmé'].includes(actuel.statut)) {
    throw erreurHttp(422, 'Seul un rendez-vous demandé ou confirmé peut être modifié.');
  }
  if (portee.medecinId !== undefined && donnees.medecin_id !== undefined && Number(donnees.medecin_id) !== portee.medecinId) {
    throw erreurHttp(403, 'Vous ne pouvez pas transférer ce rendez-vous à un autre médecin.');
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
  return obtenirRendezVous(id);
}

// Passe un rendez-vous de « Demandé » à « Confirmé ».
export async function confirmerRendezVous(id, utilisateurId = null, utilisateur = {}) {
  const actuel = await obtenirRendezVous(id, utilisateur);
  if (actuel.statut !== 'Demandé') {
    throw erreurHttp(422, 'Seul un rendez-vous demandé peut être confirmé.');
  }
  await db.query("UPDATE rendez_vous SET statut = 'Confirmé' WHERE id = ?", [id]);
  await journaliser(utilisateurId, `Confirmation du rendez-vous n°${id}`);
  return obtenirRendezVous(id);
}

// Annule un rendez-vous : il n'est jamais supprimé, son motif, son auteur, son rôle et sa date sont conservés.
// Un patient n'annule directement qu'un rendez-vous encore « Demandé » ; un rendez-vous confirmé passe par
// une demande d'annulation que la réception valide ou refuse.
export async function annulerRendezVous(id, motif, utilisateurId = null, utilisateur = {}) {
  const actuel = await obtenirRendezVous(id, utilisateur);
  if (['Annulé', 'Réalisé'].includes(actuel.statut)) {
    throw erreurHttp(422, `Un rendez-vous ${actuel.statut.toLowerCase()} ne peut pas être annulé.`);
  }
  if (utilisateur.role === 'Patient' && actuel.statut !== 'Demandé') {
    throw erreurHttp(422, "Un rendez-vous confirmé ne s'annule que par une demande d'annulation, validée par la réception.");
  }
  await db.query(
    `UPDATE rendez_vous
     SET statut = 'Annulé', date_annulation = NOW(), motif_annulation = ?, role_annulation = ?, annule_par = ?
     WHERE id = ?`,
    [motif, utilisateur.role ?? null, utilisateurId, id],
  );
  await journaliser(utilisateurId, `Annulation du rendez-vous n°${id}`);
  return obtenirRendezVous(id);
}

// Demande d'annulation d'un patient sur son rendez-vous confirmé : la réception décide ensuite.
export async function demanderAnnulationRendezVous(id, motif, utilisateurId = null, utilisateur = {}) {
  if (utilisateur.role !== 'Patient') {
    throw erreurHttp(422, "Seul un patient peut demander l'annulation : la réception et les médecins annulent directement.");
  }
  const actuel = await obtenirRendezVous(id, utilisateur);
  if (actuel.statut === 'Annulation demandée') {
    throw erreurHttp(422, "L'annulation de ce rendez-vous a déjà été demandée.");
  }
  if (actuel.statut !== 'Confirmé') {
    throw erreurHttp(422, "Seul un rendez-vous confirmé peut faire l'objet d'une demande d'annulation (un rendez-vous demandé s'annule directement).");
  }
  await db.query(
    `UPDATE rendez_vous
     SET statut = 'Annulation demandée', motif_annulation = ?, role_annulation = ?, annule_par = ?
     WHERE id = ?`,
    [motif, utilisateur.role, utilisateurId, id],
  );
  await journaliser(utilisateurId, `Demande d'annulation du rendez-vous n°${id}`);
  return obtenirRendezVous(id, utilisateur);
}

// La réception valide la demande : le rendez-vous est annulé (la demande du patient reste tracée).
export async function validerAnnulationRendezVous(id, utilisateurId = null, utilisateur = {}) {
  const actuel = await obtenirRendezVous(id, utilisateur);
  if (actuel.statut !== 'Annulation demandée') {
    throw erreurHttp(422, "Ce rendez-vous n'a pas de demande d'annulation à valider.");
  }
  await db.query("UPDATE rendez_vous SET statut = 'Annulé', date_annulation = NOW() WHERE id = ?", [id]);
  await journaliser(utilisateurId, `Validation de l'annulation du rendez-vous n°${id}`);
  return obtenirRendezVous(id, utilisateur);
}

// La réception refuse la demande : le rendez-vous redevient confirmé et la demande est effacée.
export async function refuserAnnulationRendezVous(id, motif = '', utilisateurId = null, utilisateur = {}) {
  const actuel = await obtenirRendezVous(id, utilisateur);
  if (actuel.statut !== 'Annulation demandée') {
    throw erreurHttp(422, "Ce rendez-vous n'a pas de demande d'annulation à refuser.");
  }
  await db.query(
    `UPDATE rendez_vous
     SET statut = 'Confirmé', motif_annulation = NULL, role_annulation = NULL, annule_par = NULL, date_annulation = NULL
     WHERE id = ?`,
    [id],
  );
  const precision = motif ? ` : ${motif}` : '';
  await journaliser(utilisateurId, `Refus de l'annulation du rendez-vous n°${id}${precision}`.slice(0, 250));
  return obtenirRendezVous(id, utilisateur);
}
