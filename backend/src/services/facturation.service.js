import { randomUUID } from 'node:crypto';
import { db } from '../config/database.js';

export const erreurHttp = (status, message) => Object.assign(new Error(message), { status });

// Les calculs se font en centimes pour éviter les erreurs d'arrondi.
export const centimes = (v) => Math.round(Number(v) * 100);

export async function journaliser(connexion, utilisateurId, operation) {
  await connexion.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [utilisateurId, operation]);
}

export async function transaction(travail) {
  const connexion = await db.getConnection();
  try {
    await connexion.beginTransaction();
    const resultat = await travail(connexion);
    await connexion.commit();
    return resultat;
  } catch (erreur) {
    await connexion.rollback();
    throw erreur;
  } finally {
    connexion.release();
  }
}

export function pagination({ page, limite }) {
  const p = Math.max(1, Math.trunc(Number(page)) || 1);
  const taille = Math.min(100, Math.max(1, Math.trunc(Number(limite)) || 20));
  return { page: p, limite: taille, decalage: (p - 1) * taille };
}

const SELECT_FACTURE = `
  SELECT f.id, f.reference, f.patient_id, f.statut, f.montant_total, f.created_at,
         p.identifiant AS patient_identifiant, p.nom AS patient_nom, p.prenom AS patient_prenom,
         COALESCE((SELECT SUM(montant) FROM paiements WHERE facture_id = f.id AND statut = 'Vérifié'), 0) AS montant_paye,
         COALESCE((SELECT SUM(montant) FROM paiements WHERE facture_id = f.id AND statut <> 'Refusé'), 0) AS montant_engage
  FROM factures f JOIN patients p ON p.id = f.patient_id`;

export async function listerFactures(requete) {
  const conditions = [];
  const params = [];
  if (requete.patient_id) { conditions.push('f.patient_id = ?'); params.push(Number(requete.patient_id)); }
  if (requete.statut) { conditions.push('f.statut = ?'); params.push(String(requete.statut)); }
  if (requete.q) {
    const motif = `%${String(requete.q).trim()}%`;
    conditions.push('(f.reference LIKE ? OR p.nom LIKE ? OR p.prenom LIKE ?)');
    params.push(motif, motif, motif);
  }
  const filtre = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { page, limite, decalage } = pagination(requete);

  const [[{ total }]] = await db.query(
    `SELECT COUNT(*) AS total FROM factures f JOIN patients p ON p.id = f.patient_id ${filtre}`, params);
  const [factures] = await db.query(`${SELECT_FACTURE} ${filtre} ORDER BY f.id DESC LIMIT ? OFFSET ?`, [...params, limite, decalage]);
  return { factures, pagination: { page, limite, total } };
}

// Recherche limitée aux coordonnées d'identification nécessaires à la facturation.
// Cette route ne renvoie ni téléphone, ni adresse, ni donnée médicale.
export async function rechercherPatientsFacturation({ q = '', limite = 100 } = {}) {
  const taille = Math.min(100, Math.max(1, Math.trunc(Number(limite)) || 100));
  const terme = String(q).trim();
  const params = [];
  let filtre = '';
  if (terme) {
    filtre = 'WHERE p.nom LIKE ? OR p.prenom LIKE ? OR p.identifiant LIKE ?';
    const motif = `%${terme}%`;
    params.push(motif, motif, motif);
  }
  const [patients] = await db.query(
    `SELECT p.id, p.identifiant, p.nom, p.prenom FROM patients p ${filtre}
     ORDER BY p.nom, p.prenom LIMIT ?`, [...params, taille]);
  return { patients };
}

// Le personnel financier n'a besoin que des informations du catalogue utiles
// à la saisie d'une facture, sans accès aux autres opérations de stock.
export async function rechercherProduitsFacturation({ q = '', limite = 100 } = {}) {
  const taille = Math.min(100, Math.max(1, Math.trunc(Number(limite)) || 100));
  const terme = String(q).trim();
  const params = [];
  let filtre = 'WHERE p.prix_vente > 0';
  if (terme) {
    filtre += ' AND (p.nom LIKE ? OR p.reference LIKE ?)';
    const motif = `%${terme}%`;
    params.push(motif, motif);
  }
  const [produits] = await db.query(
    `SELECT p.id, p.reference, p.nom, p.prix_vente
       FROM produits p ${filtre}
      ORDER BY p.nom LIMIT ?`, [...params, taille]);
  return { produits };
}

export async function obtenirFacture(id) {
  const [[facture]] = await db.query(`${SELECT_FACTURE} WHERE f.id = ?`, [id]);
  if (!facture) throw erreurHttp(404, 'Facture introuvable.');
  const [lignes] = await db.query(
    'SELECT id, produit_id, libelle, quantite, prix_unitaire FROM lignes_facture WHERE facture_id = ? ORDER BY id', [id]);
  return { ...facture, lignes };
}

// Ajoute à la facture les produits d'une ordonnance (sans jamais lire le diagnostic).
async function lignesOrdonnance(c, ordonnanceId, patientId) {
  const [lignes] = await c.query(
    `SELECT l.produit_id, l.quantite, k.patient_id
     FROM lignes_ordonnance l
     JOIN ordonnances o ON o.id = l.ordonnance_id
     JOIN consultations k ON k.id = o.consultation_id
     WHERE o.id = ?`, [ordonnanceId]);
  if (!lignes.length) throw erreurHttp(404, 'Ordonnance introuvable ou vide.');
  if (lignes[0].patient_id !== patientId) throw erreurHttp(409, "Cette ordonnance n'appartient pas à ce patient.");
  return lignes.map(({ produit_id, quantite }) => ({ produit_id, quantite }));
}

async function enregistrerLignes(c, factureId, lignes) {
  let total = 0;
  for (const ligne of lignes) {
    let { libelle, prix_unitaire: prix } = ligne;
    if (ligne.produit_id) {
      const [[produit]] = await c.query('SELECT nom, prix_vente FROM produits WHERE id = ?', [ligne.produit_id]);
      if (!produit) throw erreurHttp(404, `Produit ${ligne.produit_id} introuvable.`);
      if (Number(produit.prix_vente) <= 0) throw erreurHttp(409, `Aucun prix de vente pour « ${produit.nom} ».`);
      libelle = produit.nom;
      prix = produit.prix_vente;
    }
    total += centimes(prix) * ligne.quantite;
    await c.query(
      'INSERT INTO lignes_facture (facture_id, produit_id, libelle, quantite, prix_unitaire) VALUES (?, ?, ?, ?, ?)',
      [factureId, ligne.produit_id, libelle, ligne.quantite, prix]);
  }
  if (total > 999999999999) throw erreurHttp(400, 'Montant total trop élevé.');
  await c.query('UPDATE factures SET montant_total = ? WHERE id = ?', [total / 100, factureId]);
}

export async function creerFacture(donnees, utilisateurId) {
  const id = await transaction(async (c) => {
    const [[patient]] = await c.query('SELECT id FROM patients WHERE id = ?', [donnees.patient_id]);
    if (!patient) throw erreurHttp(404, 'Patient introuvable.');
    const lignes = [...donnees.lignes];
    if (donnees.ordonnance_id) lignes.push(...await lignesOrdonnance(c, donnees.ordonnance_id, donnees.patient_id));

    const [resultat] = await c.query('INSERT INTO factures (patient_id, reference) VALUES (?, ?)',
      [donnees.patient_id, `TMP-${randomUUID()}`]);
    const reference = `FAC-${new Date().getFullYear()}-${String(resultat.insertId).padStart(4, '0')}`;
    await c.query('UPDATE factures SET reference = ? WHERE id = ?', [reference, resultat.insertId]);
    await enregistrerLignes(c, resultat.insertId, lignes);
    await journaliser(c, utilisateurId, `Création de la facture ${reference}`);
    return resultat.insertId;
  });
  return obtenirFacture(id);
}

// Les lignes ne sont modifiables que tant qu'aucun paiement n'est en cours ou vérifié.
export async function modifierFacture(id, donnees, utilisateurId) {
  await transaction(async (c) => {
    const [[facture]] = await c.query('SELECT reference FROM factures WHERE id = ? FOR UPDATE', [id]);
    if (!facture) throw erreurHttp(404, 'Facture introuvable.');
    const [paiements] = await c.query("SELECT id FROM paiements WHERE facture_id = ? AND statut <> 'Refusé' FOR UPDATE", [id]);
    if (paiements.length) throw erreurHttp(409, 'Facture avec paiement : modification impossible.');
    await c.query('DELETE FROM lignes_facture WHERE facture_id = ?', [id]);
    await enregistrerLignes(c, id, donnees.lignes);
    await journaliser(c, utilisateurId, `Modification de la facture ${facture.reference}`);
  });
  return obtenirFacture(id);
}
