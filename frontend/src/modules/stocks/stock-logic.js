// Règles métier des stocks. Ce fichier ne touche jamais à l'affichage : il peut donc être testé seul.
// Règles appliquées (docs/regles-metier.md) :
//  - une sortie supérieure à la quantité disponible est refusée ;
//  - les lots dont la péremption est la plus proche sortent en premier ;
//  - un lot périmé n'est jamais délivré (il ne compte pas dans la quantité disponible).

// Un lot est signalé « péremption proche » à partir de ce nombre de jours restants.
export const NEAR_EXPIRY_DAYS = 30;

// Retourne la date du jour au format AAAA-MM-JJ.
export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

// Transforme une date AAAA-MM-JJ en date exploitable pour les calculs.
function toDate(iso) {
  return new Date(`${iso}T00:00:00Z`);
}

// Vérifie qu'une chaîne est une vraie date du calendrier (le 31 février est refusé).
export function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ''))) return false;
  const date = toDate(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

// Nombre de jours entre aujourd'hui et une date (négatif si la date est passée).
export function daysUntil(isoDate, today) {
  return Math.round((toDate(isoDate) - toDate(today)) / 86400000);
}

// Un lot est périmé quand sa date de péremption est strictement avant aujourd'hui.
export function isExpired(lot, today) {
  return daysUntil(lot.datePeremption, today) < 0;
}

// Trie les lots du plus proche de la péremption au plus lointain.
export function sortLotsByExpiry(lots) {
  return [...lots].sort((a, b) => a.datePeremption.localeCompare(b.datePeremption) || a.id - b.id);
}

// Lots d'un produit qui peuvent réellement sortir : en stock, non périmés, la péremption la plus proche d'abord.
export function availableLots(productId, lots, today) {
  return sortLotsByExpiry(lots.filter((lot) => lot.produitId === productId && lot.quantite > 0 && !isExpired(lot, today)));
}

// Quantité qu'on peut délivrer aujourd'hui pour un produit.
export function availableQuantity(productId, lots, today) {
  return availableLots(productId, lots, today).reduce((sum, lot) => sum + lot.quantite, 0);
}

// État d'un lot pour l'affichage.
export function lotStatus(lot, today) {
  if (lot.quantite === 0) return { code: 'epuise', label: 'Épuisé' };
  if (isExpired(lot, today)) return { code: 'perime', label: 'Périmé' };
  if (daysUntil(lot.datePeremption, today) <= NEAR_EXPIRY_DAYS) return { code: 'proche', label: 'Péremption proche' };
  return { code: 'ok', label: 'Valide' };
}

// État d'un produit pour l'affichage : rupture, stock bas, péremption proche ou disponible.
export function productStatus(product, lots, today) {
  const available = availableQuantity(product.id, lots, today);
  if (available === 0) return { code: 'rupture', label: 'Rupture' };
  if (available <= product.seuilAlerte) return { code: 'bas', label: 'Stock bas' };

  const hasNearLot = lots.some((lot) => lot.produitId === product.id && lot.quantite > 0 && lotStatus(lot, today).code === 'proche');
  if (hasNearLot) return { code: 'proche', label: 'Péremption proche' };
  return { code: 'ok', label: 'Disponible' };
}

// Limites de saisie : elles évitent les valeurs absurdes (quantité énorme, texte interminable).
export const MAX_QUANTITY = 100000;
export const MAX_LOT_LENGTH = 40;
export const MAX_MOTIF_LENGTH = 200;
const QUANTITY_ERROR = `La quantité doit être un nombre entier supérieur à zéro (au plus ${MAX_QUANTITY.toLocaleString('fr-FR')}).`;

// Lit une quantité saisie : seulement des chiffres (« 1e2 », « 0x10 », « 2,5 » ou « -3 » sont refusés).
// Retourne un entier entre 1 et MAX_QUANTITY, ou null si la valeur est invalide.
export function parseQuantity(value) {
  const text = typeof value === 'number' ? String(value) : String(value ?? '').trim();
  if (!/^\d+$/.test(text)) return null;
  const quantity = Number(text);
  return quantity >= 1 && quantity <= MAX_QUANTITY ? quantity : null;
}

// Prépare une sortie : refuse si la demande est invalide ou trop grande, sinon répartit la quantité sur les lots.
export function planExit(productId, quantity, lots, today) {
  const wanted = parseQuantity(quantity);
  if (wanted === null) return { ok: false, error: QUANTITY_ERROR };

  const available = availableQuantity(productId, lots, today);
  if (wanted > available) {
    return { ok: false, error: `Sortie refusée : quantité demandée (${wanted}) supérieure au stock disponible (${available}).` };
  }

  let remaining = wanted;
  const allocations = [];
  for (const lot of availableLots(productId, lots, today)) {
    if (remaining === 0) break;
    const taken = Math.min(lot.quantite, remaining);
    allocations.push({ lotId: lot.id, numeroLot: lot.numeroLot, quantite: taken });
    remaining -= taken;
  }
  return { ok: true, allocations };
}

// Retire les quantités prévues par planExit et retourne une nouvelle liste (la liste d'origine n'est pas modifiée).
export function applyAllocations(lots, allocations) {
  return lots.map((lot) => {
    const allocation = allocations.find((item) => item.lotId === lot.id);
    return allocation ? { ...lot, quantite: lot.quantite - allocation.quantite } : lot;
  });
}

// Contrôle les données d'une entrée de stock avant de l'enregistrer.
export function validateEntry(entry, products, lots, today) {
  const fail = (error) => ({ ok: false, error });

  const produitId = Number(entry.produitId);
  if (!products.some((product) => product.id === produitId)) return fail('Choisissez un produit.');

  const numeroLot = String(entry.numeroLot ?? '').trim();
  if (!numeroLot) return fail('Le numéro de lot est obligatoire.');
  if (numeroLot.length > MAX_LOT_LENGTH) return fail(`Le numéro de lot est trop long (${MAX_LOT_LENGTH} caractères au plus).`);

  const quantite = parseQuantity(entry.quantite);
  if (quantite === null) return fail(QUANTITY_ERROR);

  if (!isValidIsoDate(entry.datePeremption)) return fail('La date de péremption est obligatoire.');
  if (daysUntil(entry.datePeremption, today) < 0) return fail('Impossible d’enregistrer un lot déjà périmé.');

  const sameLot = lots.find((lot) => lot.produitId === produitId && lot.numeroLot.toLowerCase() === numeroLot.toLowerCase());
  if (sameLot && sameLot.datePeremption !== entry.datePeremption) {
    return fail(`Le lot ${sameLot.numeroLot} existe déjà avec une autre date de péremption.`);
  }

  return { ok: true, value: { produitId, numeroLot, quantite, datePeremption: entry.datePeremption } };
}

// Ajoute la quantité à un lot existant (même produit, même numéro) ou crée un nouveau lot.
export function applyEntry(lots, value, nextId) {
  const sameLot = lots.find((lot) => lot.produitId === value.produitId && lot.numeroLot.toLowerCase() === value.numeroLot.toLowerCase());

  if (sameLot) {
    const updated = { ...sameLot, quantite: sameLot.quantite + value.quantite };
    return { lots: lots.map((lot) => (lot.id === sameLot.id ? updated : lot)), lot: updated };
  }

  const created = { id: nextId, produitId: value.produitId, numeroLot: value.numeroLot, quantite: value.quantite, datePeremption: value.datePeremption };
  return { lots: [...lots, created], lot: created };
}
