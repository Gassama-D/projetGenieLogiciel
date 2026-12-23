import { db } from '../config/database.js';
import { erreurHttp, centimes, journaliser, transaction, pagination } from './facturation.service.js';

const SELECT_PAIEMENT = `
  SELECT pa.id, pa.facture_id, f.reference AS facture_reference, pa.montant, pa.mode,
         pa.reference_transaction, pa.statut, pa.created_at
  FROM paiements pa JOIN factures f ON f.id = pa.facture_id`;

export async function listerPaiements(requete) {
  const conditions = [];
  const params = [];
  if (requete.facture_id) { conditions.push('pa.facture_id = ?'); params.push(Number(requete.facture_id)); }
  if (requete.statut) { conditions.push('pa.statut = ?'); params.push(String(requete.statut)); }
  const filtre = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { page, limite, decalage } = pagination(requete);
  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM paiements pa ${filtre}`, params);
  const [paiements] = await db.query(`${SELECT_PAIEMENT} ${filtre} ORDER BY pa.id DESC LIMIT ? OFFSET ?`, [...params, limite, decalage]);
  return { paiements, pagination: { page, limite, total } };
}

export async function obtenirPaiement(id) {
  const [[paiement]] = await db.query(`${SELECT_PAIEMENT} WHERE pa.id = ?`, [id]);
  if (!paiement) throw erreurHttp(404, 'Paiement introuvable.');
  return paiement;
}

// Verrouille la facture pour éviter deux paiements simultanés.
async function verrouillerFacture(c, id) {
  const [[facture]] = await c.query('SELECT reference, montant_total FROM factures WHERE id = ? FOR UPDATE', [id]);
  if (!facture) throw erreurHttp(404, 'Facture introuvable.');
  return facture;
}

// Statut de la facture : calculé uniquement avec les paiements vérifiés.
async function actualiserStatut(c, factureId, total) {
  const [[{ paye }]] = await c.query(
    "SELECT COALESCE(SUM(montant), 0) AS paye FROM paiements WHERE facture_id = ? AND statut = 'Vérifié' FOR UPDATE", [factureId]);
  const statut = centimes(paye) === 0 ? 'Impayée' : centimes(paye) < centimes(total) ? 'Partielle' : 'Payée';
  await c.query('UPDATE factures SET statut = ? WHERE id = ?', [statut, factureId]);
}

export async function creerPaiement(donnees, utilisateurId) {
  const id = await transaction(async (c) => {
    const facture = await verrouillerFacture(c, donnees.facture_id);
    // Les paiements en attente comptent aussi, pour ne jamais encaisser deux fois.
    const [[{ engage }]] = await c.query(
      "SELECT COALESCE(SUM(montant), 0) AS engage FROM paiements WHERE facture_id = ? AND statut <> 'Refusé' FOR UPDATE",
      [donnees.facture_id]);
    if (centimes(donnees.montant) > centimes(facture.montant_total) - centimes(engage)) {
      throw erreurHttp(409, 'Le montant dépasse le reste à payer.');
    }
    if (donnees.mode === 'Orange Money') {
      const [doublon] = await c.query(
        "SELECT id FROM paiements WHERE mode = 'Orange Money' AND reference_transaction = ? AND statut <> 'Refusé'",
        [donnees.reference_transaction]);
      if (doublon.length) throw erreurHttp(409, 'Cette référence Orange Money est déjà utilisée.');
    }
    const statut = donnees.mode === 'Espèces' ? 'Vérifié' : 'En attente';
    const [resultat] = await c.query(
      'INSERT INTO paiements (facture_id, montant, mode, reference_transaction, statut) VALUES (?, ?, ?, ?, ?)',
      [donnees.facture_id, donnees.montant, donnees.mode, donnees.reference_transaction, statut]);
    await actualiserStatut(c, donnees.facture_id, facture.montant_total);
    await journaliser(c, utilisateurId, `Paiement n°${resultat.insertId} sur la facture ${facture.reference}`);
    return resultat.insertId;
  });
  return obtenirPaiement(id);
}

// statut : 'Vérifié' ou 'Refusé', uniquement depuis « En attente ».
export async function traiterPaiement(id, statut, utilisateurId) {
  const { facture_id: factureId } = await obtenirPaiement(id);
  await transaction(async (c) => {
    const facture = await verrouillerFacture(c, factureId);
    const [resultat] = await c.query("UPDATE paiements SET statut = ? WHERE id = ? AND statut = 'En attente'", [statut, id]);
    if (!resultat.affectedRows) throw erreurHttp(409, 'Ce paiement a déjà été traité.');
    await actualiserStatut(c, factureId, facture.montant_total);
    await journaliser(c, utilisateurId, `Paiement n°${id} : ${statut}`);
  });
  return obtenirPaiement(id);
}

export async function obtenirRecu(id) {
  const paiement = await obtenirPaiement(id);
  if (paiement.statut !== 'Vérifié') throw erreurHttp(409, "Le reçu n'est disponible qu'après vérification.");
  const [[facture]] = await db.query(
    `SELECT f.reference, f.montant_total, p.identifiant, p.nom, p.prenom,
       (SELECT COALESCE(SUM(montant), 0) FROM paiements
         WHERE facture_id = f.id AND statut = 'Vérifié') AS total_paye
     FROM factures f JOIN patients p ON p.id = f.patient_id WHERE f.id = ?`, [paiement.facture_id]);
  return {
    numero_recu: `REC-${String(paiement.id).padStart(5, '0')}`,
    paiement,
    facture,
    reste_a_payer: (centimes(facture.montant_total) - centimes(facture.total_paye)) / 100,
  };
}
