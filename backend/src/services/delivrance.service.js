import { db } from '../config/database.js';
import { retirerDuStock } from './inventaire.service.js';
import { estConsommable } from './regles-stock.js';
import { obtenirOrdonnance } from './ordonnances.service.js';

// Crée une erreur portant un code HTTP, interprétée ensuite par le contrôleur.
function erreurHttp(status, message) {
  return Object.assign(new Error(message), { status });
}

// Motif écrit dans les mouvements de stock. Il sert aussi à savoir si une ordonnance est déjà délivrée :
// la requête de base des ordonnances (champ « delivree ») cherche exactement ce motif.
export function motifDelivrance(ordonnanceId) {
  return `Vente - ORD-${ordonnanceId}`;
}

// Délivre une ordonnance « tout ou rien » : toutes les lignes sortent du stock dans UNE transaction.
// Si un produit manque, rien n'est retiré (422, « Stock insuffisant pour <produit> : sortie refusée. »).
export async function delivrerOrdonnance(id, utilisateur = {}) {
  const utilisateurId = utilisateur.id ?? null;
  const motif = motifDelivrance(id);

  const connexion = await db.getConnection();
  try {
    await connexion.beginTransaction();

    // Verrouille l'ordonnance : deux délivrances simultanées de la même ordonnance passent l'une après l'autre.
    const [ordonnances] = await connexion.query('SELECT id FROM ordonnances WHERE id = ? FOR UPDATE', [id]);
    if (ordonnances.length === 0) throw erreurHttp(404, 'Ordonnance introuvable.');

    const [dejaDelivree] = await connexion.query(
      "SELECT id FROM mouvements_stock WHERE type_mouvement = 'Sortie' AND motif = ? LIMIT 1",
      [motif],
    );
    if (dejaDelivree.length > 0) throw erreurHttp(422, 'Cette ordonnance a déjà été délivrée.');

    const [lignes] = await connexion.query(
      `SELECT l.produit_id, l.quantite, p.nom, p.categorie
       FROM lignes_ordonnance l JOIN produits p ON p.id = l.produit_id
       WHERE l.ordonnance_id = ? ORDER BY l.id`,
      [id],
    );
    if (lignes.length === 0) throw erreurHttp(422, 'Cette ordonnance ne contient aucune ligne à délivrer.');

    // Un consommable n'est jamais délivré à un patient : on refuse avant de retirer quoi que ce soit.
    const consommable = lignes.find((ligne) => estConsommable(ligne.categorie));
    if (consommable) {
      throw erreurHttp(422, `${consommable.nom} est un consommable : il ne peut pas être délivré à un patient.`);
    }

    for (const ligne of lignes) {
      await retirerDuStock(connexion, {
        produitId: ligne.produit_id,
        quantite: Number(ligne.quantite),
        motif,
        utilisateurId,
        messageInsuffisant: `Stock insuffisant pour ${ligne.nom} : sortie refusée.`,
      });
    }

    await connexion.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [
      utilisateurId,
      `Délivrance de l'ordonnance ORD-${id}`,
    ]);
    await connexion.commit();
  } catch (erreur) {
    await connexion.rollback();
    throw erreur;
  } finally {
    connexion.release();
  }

  return { ...(await obtenirOrdonnance(id, utilisateur)), message: 'Ordonnance délivrée.' };
}
