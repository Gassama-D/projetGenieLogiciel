import { db } from '../config/database.js';
import { erreurRegle, motifReserveDelivrance, validerProduit } from './regles-stock.js';

const MAX_QUANTITY = 100000;
const MAX_LOT_LENGTH = 40;
const MAX_MOTIF_LENGTH = 200;
const ETATS_MATERIEL = new Set(['Bon état', 'À réparer', 'En panne']);

function erreur(status, message) {
  return Object.assign(new Error(message), { status });
}

function entierPositif(value, maximum = MAX_QUANTITY) {
  const texte = String(value ?? '').trim();
  if (!/^\d+$/.test(texte)) return null;
  const nombre = Number(texte);
  return Number.isInteger(nombre) && nombre >= 1 && nombre <= maximum ? nombre : null;
}

function dateIsoValide(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(date || ''));
}

// Retire le stock dans une transaction déjà ouverte.
// Utilise la règle FEFO : les lots qui périment en premier sortent en premier.
export async function retirerDuStock(connexion, {
  produitId,
  quantite,
  motif,
  utilisateurId = null,
  messageInsuffisant = 'La sortie dépasse le stock disponible.',
}) {
  const [lots] = await connexion.query(
    `SELECT id, numero_lot, quantite
     FROM lots
     WHERE produit_id = ?
       AND date_peremption >= CURDATE()
       AND quantite > 0
     ORDER BY date_peremption, id
     FOR UPDATE`,
    [produitId],
  );

  const disponible = lots.reduce(
    (total, lot) => total + Number(lot.quantite),
    0,
  );

  if (disponible < quantite) {
    throw erreur(422, messageInsuffisant);
  }

  let restant = quantite;
  const allocations = [];

  for (const lot of lots) {
    if (!restant) break;

    const sorti = Math.min(restant, Number(lot.quantite));

    await connexion.query(
      'UPDATE lots SET quantite = quantite - ? WHERE id = ?',
      [sorti, lot.id],
    );

    await connexion.query(
      `INSERT INTO mouvements_stock
       (lot_id, type_mouvement, quantite, motif, utilisateur_id)
       VALUES (?, 'Sortie', ?, ?, ?)`,
      [lot.id, sorti, motif, utilisateurId],
    );

    allocations.push({
      lot_id: lot.id,
      numero_lot: lot.numero_lot,
      quantite: sorti,
    });

    restant -= sorti;
  }

  return allocations;
}

// Liste le catalogue avec la quantité encore disponible dans les lots non périmés.
export async function listerProduits(recherche = '') {
  const terme = `%${String(recherche).trim()}%`;

  const [lignes] = await db.query(
    `SELECT p.id, p.reference, p.nom, p.categorie, p.seuil_alerte,
            COALESCE(SUM(CASE WHEN l.date_peremption >= CURDATE() THEN l.quantite ELSE 0 END), 0) AS quantite_disponible
       FROM produits p
       LEFT JOIN lots l ON l.produit_id = p.id
      WHERE p.reference LIKE ? OR p.nom LIKE ? OR COALESCE(p.categorie, '') LIKE ?
      GROUP BY p.id, p.reference, p.nom, p.categorie, p.seuil_alerte
      ORDER BY p.nom`,
    [terme, terme, terme],
  );

  return lignes;
}

// Liste les lots d'un produit, avec un filtre optionnel utilisé par l'écran stocks.
export async function listerLots(produitId = null) {
  const valeurs = [];
  let filtre = '';

  if (produitId !== null && produitId !== undefined && produitId !== '') {
    const id = entierPositif(produitId);

    if (!id) {
      throw erreur(422, 'L’identifiant du produit est invalide.');
    }

    filtre = 'WHERE l.produit_id = ?';
    valeurs.push(id);
  }

  const [lignes] = await db.query(
    `SELECT l.id, l.produit_id, l.numero_lot, l.quantite, l.date_peremption, p.nom AS produit
       FROM lots l JOIN produits p ON p.id = l.produit_id
       ${filtre}
      ORDER BY l.date_peremption, l.id`,
    valeurs,
  );

  return lignes;
}

// Retourne l'historique paginé des mouvements de stock.
export async function listerMouvements(page = 1, limite = 50) {
  const pageNumber = Math.max(1, Number(page) || 1);
  const limitNumber = Math.min(100, Math.max(1, Number(limite) || 50));
  const offset = (pageNumber - 1) * limitNumber;

  const [lignes] = await db.query(
    `SELECT m.id, m.lot_id, l.numero_lot, p.nom AS produit, m.type_mouvement,
            m.quantite, m.motif, u.nom_complet AS utilisateur, m.created_at
       FROM mouvements_stock m
       JOIN lots l ON l.id = m.lot_id
       JOIN produits p ON p.id = l.produit_id
       LEFT JOIN utilisateurs u ON u.id = m.utilisateur_id
      ORDER BY m.created_at DESC, m.id DESC LIMIT ? OFFSET ?`,
    [limitNumber, offset],
  );

  return {
    page: pageNumber,
    limite: limitNumber,
    mouvements: lignes,
  };
}

// Ajoute une entrée et son mouvement dans la même transaction.
export async function creerEntree(
  {
    produit_id: produitId,
    numero_lot: numeroLot,
    quantite,
    date_peremption: datePeremption,
  },
  utilisateurId = null,
) {
  const productId = entierPositif(produitId);
  const quantity = entierPositif(quantite);
  const lot = String(numeroLot || '').trim();

  if (!productId) throw erreur(422, 'Le produit est obligatoire.');

  if (!lot || lot.length > MAX_LOT_LENGTH) {
    throw erreur(422, `Le numéro de lot doit contenir au plus ${MAX_LOT_LENGTH} caractères.`);
  }

  if (!quantity) {
    throw erreur(422, 'La quantité doit être un entier positif.');
  }

  if (
    !dateIsoValide(datePeremption)
    || datePeremption < new Date().toISOString().slice(0, 10)
  ) {
    throw erreur(422, 'La date de péremption doit être valide et future.');
  }

  const connexion = await db.getConnection();

  try {
    await connexion.beginTransaction();

    const [produits] = await connexion.query(
      'SELECT id FROM produits WHERE id = ? FOR UPDATE',
      [productId],
    );

    if (!produits[0]) {
      throw erreur(404, 'Produit introuvable.');
    }

    const [lots] = await connexion.query(
      `SELECT id, DATE_FORMAT(date_peremption, '%Y-%m-%d') AS date_peremption
       FROM lots
       WHERE produit_id = ? AND numero_lot = ?
       FOR UPDATE`,
      [productId, lot],
    );

    let lotId;

    if (lots[0]) {
      if (String(lots[0].date_peremption).slice(0, 10) !== datePeremption) {
        throw erreur(422, 'Ce lot existe déjà avec une autre date de péremption.');
      }

      lotId = lots[0].id;

      await connexion.query(
        'UPDATE lots SET quantite = quantite + ? WHERE id = ?',
        [quantity, lotId],
      );
    } else {
      const [resultat] = await connexion.query(
        `INSERT INTO lots
         (produit_id, numero_lot, quantite, date_peremption)
         VALUES (?, ?, ?, ?)`,
        [productId, lot, quantity, datePeremption],
      );

      lotId = resultat.insertId;
    }

    await connexion.query(
      `INSERT INTO mouvements_stock
       (lot_id, type_mouvement, quantite, motif, utilisateur_id)
       VALUES (?, 'Entrée', ?, 'Réception de stock', ?)`,
      [lotId, quantity, utilisateurId],
    );

    await connexion.query(
      'INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)',
      [utilisateurId, `Entrée de stock : lot ${lot}`],
    );

    await connexion.commit();

    return {
      lot_id: lotId,
      quantite: quantity,
      message: 'Entrée de stock enregistrée.',
    };
  } catch (error) {
    await connexion.rollback();
    throw error;
  } finally {
    connexion.release();
  }
}

// Sort les lots selon la règle FEFO et refuse toute sortie partiellement réalisable.
export async function creerSortie(
  { produit_id: produitId, quantite, motif },
  utilisateurId = null,
) {
  const productId = entierPositif(produitId);
  const quantity = entierPositif(quantite);
  const reason = String(motif || '').trim();

  if (!productId || !quantity) {
    throw erreur(422, 'Le produit et une quantité entière positive sont obligatoires.');
  }

  if (!reason || reason.length > MAX_MOTIF_LENGTH) {
    throw erreur(422, `Le motif est obligatoire et limité à ${MAX_MOTIF_LENGTH} caractères.`);
  }

  // Une délivrance à un patient passe uniquement par une ordonnance (POST /ordonnances/:id/delivrer).
  if (motifReserveDelivrance(reason)) {
    throw erreur(422, 'Une délivrance à un patient doit passer par une ordonnance : choisissez ce motif dans la page Pharmacie.');
  }

  const connexion = await db.getConnection();

  try {
    await connexion.beginTransaction();

    const [lots] = await connexion.query(
      `SELECT id, numero_lot, quantite
       FROM lots
       WHERE produit_id = ?
         AND date_peremption >= CURDATE()
         AND quantite > 0
       ORDER BY date_peremption, id
       FOR UPDATE`,
      [productId],
    );

    const disponible = lots.reduce(
      (total, lot) => total + Number(lot.quantite),
      0,
    );

    if (disponible < quantity) {
      throw erreur(422, 'La sortie dépasse le stock disponible.');
    }

    let restant = quantity;
    const allocations = [];

    for (const lot of lots) {
      if (!restant) break;

      const sorti = Math.min(restant, Number(lot.quantite));

      await connexion.query(
        'UPDATE lots SET quantite = quantite - ? WHERE id = ?',
        [sorti, lot.id],
      );

      await connexion.query(
        `INSERT INTO mouvements_stock
         (lot_id, type_mouvement, quantite, motif, utilisateur_id)
         VALUES (?, 'Sortie', ?, ?, ?)`,
        [lot.id, sorti, reason, utilisateurId],
      );

      allocations.push({
        lot_id: lot.id,
        numero_lot: lot.numero_lot,
        quantite: sorti,
      });

      restant -= sorti;
    }

    await connexion.query(
      'INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)',
      [utilisateurId, `Sortie de stock : produit ${productId}`],
    );

    await connexion.commit();

    return {
      allocations,
      message: 'Sortie de stock enregistrée.',
    };
  } catch (error) {
    await connexion.rollback();
    throw error;
  } finally {
    connexion.release();
  }
}

// Liste le matériel avec son prochain entretien et son état officiel.
export async function listerMateriel() {
  const [lignes] = await db.query(
    `SELECT m.id, m.designation, m.categorie, m.localisation, m.etat,
            m.prochaine_maintenance, m.date_enregistrement
       FROM materiels m
       ORDER BY m.designation`,
  );

  return lignes;
}

// Retourne les dernières opérations pour que l'écran Matériel puisse afficher l'historique réel.
export async function listerOperationsMateriel() {
  const [lignes] = await db.query(
    `SELECT o.id, o.materiel_id, m.designation, o.action, u.nom_complet AS utilisateur, o.created_at
       FROM materiel_operations o
       JOIN materiels m ON m.id = o.materiel_id
       LEFT JOIN utilisateurs u ON u.id = o.utilisateur_id
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT 50`,
  );

  return lignes;
}

// Ajoute un équipement et garde une trace de l'opération.
export async function creerMateriel(
  {
    designation,
    categorie,
    localisation,
    prochaine_maintenance: prochaineMaintenance,
  },
  utilisateurId = null,
) {
  const nom = String(designation || '').trim();

  if (nom.length < 2 || nom.length > 100) {
    throw erreur(422, 'La désignation doit contenir entre 2 et 100 caractères.');
  }

  if (!String(categorie || '').trim() || !String(localisation || '').trim()) {
    throw erreur(422, 'La catégorie et la localisation sont obligatoires.');
  }

  if (!dateIsoValide(prochaineMaintenance)) {
    throw erreur(422, 'La prochaine maintenance est obligatoire.');
  }

  const [resultat] = await db.query(
    `INSERT INTO materiels
     (designation, categorie, localisation, etat, prochaine_maintenance, date_enregistrement)
     VALUES (?, ?, ?, 'Bon état', ?, CURDATE())`,
    [nom, String(categorie).trim(), String(localisation).trim(), prochaineMaintenance],
  );

  await db.query(
    `INSERT INTO materiel_operations
     (materiel_id, action, utilisateur_id)
     VALUES (?, ?, ?)`,
    [resultat.insertId, 'Équipement enregistré', utilisateurId],
  );

  return {
    id: resultat.insertId,
    message: 'Équipement enregistré.',
  };
}

// Change uniquement vers un état du cahier des charges et journalise le changement.
export async function changerEtatMateriel(id, etat, utilisateurId = null) {
  const materielId = entierPositif(id);

  if (!materielId || !ETATS_MATERIEL.has(etat)) {
    throw erreur(422, 'État du matériel invalide.');
  }

  const [resultat] = await db.query(
    'UPDATE materiels SET etat = ? WHERE id = ?',
    [etat, materielId],
  );

  if (!resultat.affectedRows) {
    throw erreur(404, 'Équipement introuvable.');
  }

  await db.query(
    `INSERT INTO materiel_operations
     (materiel_id, action, utilisateur_id)
     VALUES (?, ?, ?)`,
    [materielId, `État changé : ${etat}`, utilisateurId],
  );

  return {
    id: materielId,
    etat,
    message: 'État du matériel mis à jour.',
  };
}
// Création d'un produit du catalogue (référence unique).
export async function creerProduit(donnees, utilisateurId = null) {
  const produit = validerProduit(donnees);
  const connexion = await db.getConnection();
  try {
    await connexion.beginTransaction();
    const [existant] = await connexion.query('SELECT id FROM produits WHERE reference = ? FOR UPDATE', [produit.reference]);
    if (existant[0]) throw erreurRegle(409, 'Cette référence existe déjà.');
    const [resultat] = await connexion.query(
      `INSERT INTO produits (reference, nom, categorie, prix_achat, prix_vente, seuil_alerte)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [produit.reference, produit.nom, produit.categorie, produit.prix_achat, produit.prix_vente, produit.seuil_alerte],
    );
    await connexion.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [
      utilisateurId,
      `Création du produit ${produit.reference}`,
    ]);
    await connexion.commit();
    return { id: resultat.insertId, ...produit, message: 'Produit créé.' };
  } catch (error) {
    await connexion.rollback();
    throw error;
  } finally {
    connexion.release();
  }
}

// Modification d'un produit : seuls les champs envoyés changent.
export async function modifierProduit(id, donnees, utilisateurId = null) {
  const produitId = entierPositif(id);
  if (!produitId) throw erreur(404, 'Produit introuvable.');
  const champs = validerProduit(donnees, { partiel: true });
  const connexion = await db.getConnection();
  try {
    await connexion.beginTransaction();
    const [produits] = await connexion.query('SELECT id FROM produits WHERE id = ? FOR UPDATE', [produitId]);
    if (!produits[0]) throw erreur(404, 'Produit introuvable.');
    if (champs.reference !== undefined) {
      const [doublon] = await connexion.query('SELECT id FROM produits WHERE reference = ? AND id <> ?', [champs.reference, produitId]);
      if (doublon[0]) throw erreurRegle(409, 'Cette référence existe déjà.');
    }
    const colonnes = Object.keys(champs);
    await connexion.query(
      `UPDATE produits SET ${colonnes.map((colonne) => `${colonne} = ?`).join(', ')} WHERE id = ?`,
      [...colonnes.map((colonne) => champs[colonne]), produitId],
    );
    await connexion.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [
      utilisateurId,
      `Modification du produit ${produitId}`,
    ]);
    await connexion.commit();
    return { id: produitId, ...champs, message: 'Produit modifié.' };
  } catch (error) {
    await connexion.rollback();
    throw error;
  } finally {
    connexion.release();
  }
}
