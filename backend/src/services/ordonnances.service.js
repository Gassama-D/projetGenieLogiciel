import { db } from '../config/database.js';
import { estConsommable } from './regles-stock.js';

// Requête de base : une ordonnance avec le patient et le médecin de sa consultation.
const SELECT_ORDONNANCE = `
  SELECT o.id, o.consultation_id,
         DATE_FORMAT(o.date_ordonnance, '%Y-%m-%d') AS date_ordonnance,
         c.patient_id, c.medecin_id,
         p.identifiant AS patient_identifiant, p.nom AS patient_nom, p.prenom AS patient_prenom,
         m.nom_complet AS medecin_nom,
         EXISTS (SELECT 1 FROM mouvements_stock ms
                 WHERE ms.type_mouvement = 'Sortie' AND ms.motif = CONCAT('Vente - ORD-', o.id)) AS delivree
  FROM ordonnances o
  JOIN consultations c ON c.id = o.consultation_id
  JOIN patients p ON p.id = c.patient_id
  JOIN personnel m ON m.id = c.medecin_id`;

// Crée une erreur portant un code HTTP, interprétée ensuite par le contrôleur.
function erreurHttp(status, message) {
  return Object.assign(new Error(message), { status });
}

// Portée d'accès déduite de la session : un médecin ne voit que ses propres ordonnances.
function porteeDe(utilisateur = {}) {
  if (utilisateur.role !== 'Médecin') return {};
  if (!utilisateur.medecinId) throw erreurHttp(403, 'Votre compte médecin n’est pas encore rattaché au personnel.');
  return { medecinId: Number(utilisateur.medecinId) };
}

// Contrôle d'accès à l'objet : refuse l'ordonnance d'un autre médecin.
function verifierAcces(ordonnance, portee) {
  if (portee.medecinId !== undefined && Number(ordonnance.medecin_id) !== portee.medecinId) {
    throw erreurHttp(403, 'Cette ordonnance ne fait pas partie de votre périmètre médical.');
  }
}

// Date du jour au format AAAA-MM-JJ (heure locale du serveur).
function dateDuJour() {
  const maintenant = new Date();
  const deuxChiffres = (nombre) => String(nombre).padStart(2, '0');
  return `${maintenant.getFullYear()}-${deuxChiffres(maintenant.getMonth() + 1)}-${deuxChiffres(maintenant.getDate())}`;
}

// Ajoute une ligne au journal des opérations (jamais le contenu médical).
async function journaliser(connexion, utilisateurId, operation) {
  await connexion.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [
    utilisateurId,
    operation,
  ]);
}

// Liste paginée, filtrable par patient et par consultation.
// La portée issue de la session s'ajoute toujours aux filtres demandés dans l'URL.
export async function listerOrdonnances(requete = {}, utilisateur = {}) {
  const { patient_id: patientId, consultation_id: consultationId, page, limite } = requete;
  const portee = porteeDe(utilisateur);
  const pageCourante = Math.max(1, Number(page) || 1);
  const taille = Math.min(100, Math.max(1, Number(limite) || 20));
  const conditions = [];
  const params = [];

  if (portee.medecinId !== undefined) {
    conditions.push('c.medecin_id = ?');
    params.push(portee.medecinId);
  }
  if (patientId) {
    conditions.push('c.patient_id = ?');
    params.push(Number(patientId));
  }
  if (consultationId) {
    conditions.push('o.consultation_id = ?');
    params.push(Number(consultationId));
  }
  const filtre = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [[{ total }]] = await db.query(
    `SELECT COUNT(*) AS total FROM ordonnances o JOIN consultations c ON c.id = o.consultation_id ${filtre}`,
    params,
  );
  const [ordonnances] = await db.query(
    `${SELECT_ORDONNANCE} ${filtre} ORDER BY o.id DESC LIMIT ? OFFSET ?`,
    [...params, taille, (pageCourante - 1) * taille],
  );

  return { ordonnances, pagination: { page: pageCourante, limite: taille, total } };
}

// Retourne une ordonnance avec toutes ses lignes (404 si elle n'existe pas, 403 si elle ne concerne pas l'utilisateur).
export async function obtenirOrdonnance(id, utilisateur = {}) {
  const [entetes] = await db.query(`${SELECT_ORDONNANCE} WHERE o.id = ?`, [id]);
  if (entetes.length === 0) throw erreurHttp(404, 'Ordonnance introuvable.');
  verifierAcces(entetes[0], porteeDe(utilisateur));

  const [lignes] = await db.query(
    'SELECT id, produit_id, designation, duree, quantite FROM lignes_ordonnance WHERE ordonnance_id = ? ORDER BY id',
    [id],
  );
  return { ...entetes[0], lignes };
}

// Crée une ordonnance et ses lignes en une seule opération.
export async function creerOrdonnance(donnees, utilisateurId = null, utilisateur = {}) {
  const portee = porteeDe(utilisateur);
  const [consultations] = await db.query('SELECT id, medecin_id FROM consultations WHERE id = ?', [
    donnees.consultation_id,
  ]);
  if (consultations.length === 0) throw erreurHttp(404, 'Consultation introuvable.');
  // Un médecin ne prescrit que sur ses propres consultations.
  if (portee.medecinId !== undefined && Number(consultations[0].medecin_id) !== portee.medecinId) {
    throw erreurHttp(403, 'Vous ne pouvez pas prescrire pour une consultation d’un autre médecin.');
  }

  // Tous les produits prescrits doivent exister ; la désignation par défaut est le nom du produit.
  const identifiantsProduits = [...new Set(donnees.lignes.map((ligne) => ligne.produit_id))];
  const [produits] = await db.query('SELECT id, nom, categorie FROM produits WHERE id IN (?)', [identifiantsProduits]);
  const nomsProduits = new Map(produits.map((produit) => [produit.id, produit.nom]));
  const inconnu = identifiantsProduits.find((identifiant) => !nomsProduits.has(identifiant));
  if (inconnu) throw erreurHttp(404, `Produit introuvable (identifiant ${inconnu}).`);

  const interdit = produits.find((produit) => estConsommable(produit.categorie));
  if (interdit) throw erreurHttp(422, `${interdit.nom} est un consommable : il ne peut pas être prescrit à un patient.`);

  const connexion = await db.getConnection();
  try {
    await connexion.beginTransaction();

    const [resultat] = await connexion.query(
      'INSERT INTO ordonnances (consultation_id, date_ordonnance) VALUES (?, ?)',
      [donnees.consultation_id, dateDuJour()],
    );
    const ordonnanceId = resultat.insertId;

    const lignes = donnees.lignes.map((ligne) => [
      ordonnanceId,
      ligne.produit_id,
      ligne.designation ?? nomsProduits.get(ligne.produit_id),
      ligne.duree ?? null,
      ligne.quantite,
    ]);
    await connexion.query(
      'INSERT INTO lignes_ordonnance (ordonnance_id, produit_id, designation, duree, quantite) VALUES ?',
      [lignes],
    );

    await journaliser(connexion, utilisateurId, `Création de l'ordonnance n°${ordonnanceId}`);
    await connexion.commit();
    return obtenirOrdonnance(ordonnanceId);
  } catch (erreur) {
    await connexion.rollback();
    throw erreur;
  } finally {
    connexion.release();
  }
}