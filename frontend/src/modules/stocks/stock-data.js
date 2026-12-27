// Données temporaires des stocks, en attendant les réponses de l'API (tables produits, lots, mouvements_stock).
// Les dates de démonstration sont calculées à partir d'aujourd'hui pour toujours montrer des alertes réalistes.
import { MAX_MOTIF_LENGTH, applyAllocations, applyEntry, planExit, todayIso, validateEntry } from './stock-logic.js';
import { apiRequest } from '../../services/api.js';
import { apiMode, describeApiError } from './mode-api.js';

// Catalogue de démonstration : même structure que la table `produits` (seuil_alerte devient seuilAlerte).
export let products = [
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
let inventorySource = 'local';
let inventoryError = '';
let lastSyncAttempt = 0;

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

// En mode API, on ne montre jamais le catalogue de démonstration : tout vient du serveur.
if (apiMode()) {
  products = [];
  lots = [];
  movements = [];
}

// Message d'erreur du serveur à afficher en haut des pages (vide si tout va bien).
export function getInventoryError() {
  return inventoryError;
}

// Retourne des copies pour que l'affichage ne modifie jamais les données par erreur.
export function getLots() {
  return lots.map((lot) => ({ ...lot }));
}

export function getMovements() {
  return movements.map((movement) => ({ ...movement }));
}

// Convertit les noms SQL en noms utilisés par l'interface afin que le backend et le secours local
// puissent alimenter exactement les mêmes tableaux.
function mapProduct(row) {
  return {
    id: Number(row.id),
    reference: row.reference,
    nom: row.nom,
    categorie: row.categorie || '',
    seuilAlerte: Number(row.seuil_alerte ?? row.seuilAlerte ?? 0),
  };
}

function mapLot(row) {
  return {
    id: Number(row.id),
    produitId: Number(row.produit_id ?? row.produitId),
    numeroLot: row.numero_lot ?? row.numeroLot,
    quantite: Number(row.quantite),
    datePeremption: String(row.date_peremption ?? row.datePeremption).slice(0, 10),
  };
}

function mapMovement(row) {
  return {
    id: Number(row.id),
    lotId: Number(row.lot_id ?? row.lotId),
    numeroLot: row.numero_lot ?? row.numeroLot,
    produitId: Number(row.produit_id ?? row.produitId ?? 0),
    produitNom: row.produit ?? row.produitNom ?? '',
    type: row.type_mouvement ?? row.type,
    quantite: Number(row.quantite),
    motif: row.motif || '',
    utilisateur: row.utilisateur || 'Système',
    date: String(row.created_at ?? row.date ?? '').replace('T', ' ').slice(0, 16),
  };
}

// Charge le catalogue et les mouvements réels.
// Mode API : en cas d'erreur (401, 403, 500, réseau), les listes sont vidées et l'erreur est affichée.
// Mode démonstration : les données locales restent utilisées.
export async function syncInventoryFromApi({ force = false } = {}) {
  const now = Date.now();
  if (!force && now - lastSyncAttempt < 1500) return inventorySource === 'api';
  lastSyncAttempt = now;

  try {
    const [productRows, lotRows, movementResponse] = await Promise.all([
      apiRequest('/produits'),
      apiRequest('/lots'),
      apiRequest('/mouvements-stock?limite=100'),
    ]);
    products = productRows.map(mapProduct);
    lots = lotRows.map(mapLot);
    movements = (movementResponse.mouvements || []).map(mapMovement);
    nextLotId = lots.reduce((max, lot) => Math.max(max, lot.id), 0) + 1;
    nextMovementId = movements.reduce((max, movement) => Math.max(max, movement.id), 0) + 1;
    inventorySource = 'api';
    inventoryError = '';
    return true;
  } catch (error) {
    if (!apiMode()) return false;
    products = [];
    lots = [];
    movements = [];
    inventorySource = 'error';
    inventoryError = describeApiError(error);
    return true;
  }
}

export function inventoryUsesApi() {
  return inventorySource === 'api';
}

// Écrit dans l'API si elle est disponible ; sinon conserve le comportement local de démonstration.
export async function recordEntryWithApi(input) {
  if (apiMode() && !inventoryUsesApi()) return { ok: false, error: inventoryError || 'Le serveur n’est pas joignable : entrée non enregistrée.' };
  if (!inventoryUsesApi()) return recordEntry(input);
  try {
    const response = await apiRequest('/stock/entrees', {
      method: 'POST',
      body: JSON.stringify({ produit_id: input.produitId, numero_lot: input.numeroLot, quantite: input.quantite, date_peremption: input.datePeremption }),
    });
    await syncInventoryFromApi({ force: true });
    return { ok: true, message: response.message || 'Entrée de stock enregistrée.' };
  } catch (error) {
    return { ok: false, error: error instanceof TypeError ? describeApiError(error) : error.message };
  }
}

export async function recordExitWithApi(input) {
  if (apiMode() && !inventoryUsesApi()) return { ok: false, error: inventoryError || 'Le serveur n’est pas joignable : sortie non enregistrée.' };
  if (!inventoryUsesApi()) return recordExit(input);
  try {
    const response = await apiRequest('/stock/sorties', {
      method: 'POST',
      body: JSON.stringify({ produit_id: input.produitId, quantite: input.quantite, motif: input.motif }),
    });
    await syncInventoryFromApi({ force: true });
    return { ok: true, message: response.message || 'Sortie de stock enregistrée.' };
  } catch (error) {
    return { ok: false, error: error instanceof TypeError ? describeApiError(error) : error.message };
  }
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
