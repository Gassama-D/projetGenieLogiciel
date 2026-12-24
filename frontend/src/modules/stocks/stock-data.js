// Données temporaires des stocks, en attendant les réponses de l'API (tables produits, lots, mouvements_stock).
// Les dates de démonstration sont calculées à partir d'aujourd'hui pour toujours montrer des alertes réalistes.
import { MAX_MOTIF_LENGTH, applyAllocations, applyEntry, planExit, todayIso, validateEntry } from './stock-logic.js';

// Catalogue de démonstration : même structure que la table `produits` (seuil_alerte devient seuilAlerte).
export const products = [
  { id: 1, reference: 'MED-001', nom: 'Paracétamol 500 mg', categorie: 'Antalgique', seuilAlerte: 50 },
  { id: 2, reference: 'MED-002', nom: 'Amoxicilline 500 mg', categorie: 'Antibiotique', seuilAlerte: 40 },
  { id: 3, reference: 'MED-003', nom: 'Ibuprofène 400 mg', categorie: 'Anti-inflammatoire', seuilAlerte: 30 },
  { id: 4, reference: 'MED-004', nom: 'Sérum physiologique 0,9 %', categorie: 'Perfusion', seuilAlerte: 20 },
  { id: 5, reference: 'MED-005', nom: 'Artéméther-Luméfantrine', categorie: 'Antipaludique', seuilAlerte: 30 },
  { id: 6, reference: 'CON-001', nom: 'Gants médicaux', categorie: 'Consommable', seuilAlerte: 100 },
  { id: 7, reference: 'CON-002', nom: 'Seringues 5 ml', categorie: 'Consommable', seuilAlerte: 100 },
  { id: 8, reference: 'CON-003', nom: 'Compresses stériles', categorie: 'Consommable', seuilAlerte: 80 },
];

let lots = [];
let movements = [];
let nextLotId = 1;
let nextMovementId = 1;

// Retourne la date du jour décalée de quelques jours, au format AAAA-MM-JJ.
function inDays(days, today) {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Remet les données de démonstration à zéro (utilisé au démarrage et par les tests).
export function resetStore(today = todayIso()) {
  lots = [
    { id: 1, produitId: 1, numeroLot: 'PCM-2301', quantite: 12, datePeremption: inDays(20, today) },
    { id: 2, produitId: 1, numeroLot: 'PCM-2405', quantite: 300, datePeremption: inDays(240, today) },
    { id: 3, produitId: 2, numeroLot: 'AMX-2312', quantite: 25, datePeremption: inDays(90, today) },
    { id: 4, produitId: 3, numeroLot: 'IBU-2404', quantite: 150, datePeremption: inDays(400, today) },
    { id: 5, produitId: 4, numeroLot: 'SER-2208', quantite: 30, datePeremption: inDays(-15, today) },
    { id: 6, produitId: 5, numeroLot: 'ACT-2403', quantite: 60, datePeremption: inDays(150, today) },
    { id: 7, produitId: 6, numeroLot: 'GAN-2401', quantite: 18, datePeremption: inDays(700, today) },
    { id: 8, produitId: 7, numeroLot: 'SER5-2402', quantite: 9, datePeremption: inDays(600, today) },
    { id: 9, produitId: 8, numeroLot: 'CMP-2405', quantite: 400, datePeremption: inDays(500, today) },
  ];
  movements = [];
  nextLotId = lots.length + 1;
  nextMovementId = 1;
}

resetStore();

// Retourne des copies pour que l'affichage ne modifie jamais les données par erreur.
export function getLots() {
  return lots.map((lot) => ({ ...lot }));
}

export function getMovements() {
  return movements.map((movement) => ({ ...movement }));
}

// Date et heure affichées dans l'historique.
function timestamp(now) {
  return now.toISOString().slice(0, 16).replace('T', ' ');
}

// Enregistre une ligne dans l'historique des mouvements (le plus récent en premier).
function logMovement({ lot, type, quantite, motif, utilisateur, now }) {
  const product = products.find((item) => item.id === lot.produitId);
  movements.unshift({
    id: nextMovementId++,
    lotId: lot.id,
    numeroLot: lot.numeroLot,
    produitId: lot.produitId,
    produitNom: product.nom,
    type,
    quantite,
    motif,
    utilisateur,
    date: timestamp(now),
  });
}

// Enregistre une sortie de stock (délivrance, casse, perte...). La règle FEFO est appliquée par planExit.
export function recordExit({ produitId, quantite, motif, utilisateur, today = todayIso(), now = new Date() }) {
  const product = products.find((item) => item.id === Number(produitId));
  if (!product) return { ok: false, error: 'Choisissez un produit.' };
  if (!String(motif ?? '').trim()) return { ok: false, error: 'Le motif de la sortie est obligatoire.' };
  if (String(motif).trim().length > MAX_MOTIF_LENGTH) return { ok: false, error: `Le motif est trop long (${MAX_MOTIF_LENGTH} caractères au plus).` };

  const plan = planExit(product.id, quantite, lots, today);
  if (!plan.ok) return plan;

  lots = applyAllocations(lots, plan.allocations);
  plan.allocations.forEach((allocation) => {
    const lot = lots.find((item) => item.id === allocation.lotId);
    logMovement({ lot, type: 'Sortie', quantite: allocation.quantite, motif: String(motif).trim(), utilisateur, now });
  });

  const detail = plan.allocations.map((allocation) => `${allocation.quantite} du lot ${allocation.numeroLot}`).join(', ');
  return { ok: true, allocations: plan.allocations, message: `Sortie enregistrée : ${Number(quantite)} × ${product.nom} (${detail}).` };
}

// Enregistre l'arrivée d'un lot (nouveau lot ou réapprovisionnement d'un lot existant).
export function recordEntry({ produitId, numeroLot, quantite, datePeremption, utilisateur, today = todayIso(), now = new Date() }) {
  const check = validateEntry({ produitId, numeroLot, quantite, datePeremption }, products, lots, today);
  if (!check.ok) return check;

  const result = applyEntry(lots, check.value, nextLotId);
  if (result.lot.id === nextLotId) nextLotId += 1;
  lots = result.lots;

  const product = products.find((item) => item.id === check.value.produitId);
  logMovement({ lot: result.lot, type: 'Entrée', quantite: check.value.quantite, motif: 'Réception de lot', utilisateur, now });
  return { ok: true, lot: result.lot, message: `Entrée enregistrée : ${check.value.quantite} × ${product.nom} (lot ${result.lot.numeroLot}).` };
}

// Entrées prêtes pour le journal des opérations (module journal de la coordination).
export function getStockJournal() {
  return movements.map((movement) => ({
    time: movement.date,
    actor: movement.utilisateur,
    action: `${movement.type} de stock : ${movement.quantite} × ${movement.produitNom}`,
    target: `Lot ${movement.numeroLot}`,
    type: 'Stock',
  }));
}
