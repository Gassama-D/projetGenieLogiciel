// Tests unitaires des règles de stock. Lancer depuis la racine du projet : node --test "tests/unit/*.test.mjs"
import './faux-navigateur.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_QUANTITY, applyAllocations, applyEntry, availableQuantity, daysUntil, isValidIsoDate, lotStatus, parseQuantity, planExit, productStatus, sortLotsByExpiry, validateEntry,
} from '../../frontend/src/modules/stocks/stock-logic.js';
import { getLots, getMovements, products, recordEntry, recordExit, resetStore, getStockJournal } from '../../frontend/src/modules/stocks/stock-data.js';

const TODAY = '2026-12-19';
const paracetamol = { id: 1, reference: 'MED-001', nom: 'Paracétamol', categorie: 'Antalgique', seuilAlerte: 50 };

// Lots de test : A expire le plus tôt, B plus tard, C est périmé.
const lots = [
  { id: 1, produitId: 1, numeroLot: 'B', quantite: 100, datePeremption: '2027-06-01' },
  { id: 2, produitId: 1, numeroLot: 'A', quantite: 10, datePeremption: '2027-01-15' },
  { id: 3, produitId: 1, numeroLot: 'C', quantite: 500, datePeremption: '2026-12-01' },
  { id: 4, produitId: 2, numeroLot: 'X', quantite: 999, datePeremption: '2027-06-01' },
];

test('les dates : jours restants et validité', () => {
  assert.equal(daysUntil('2026-12-29', TODAY), 10);
  assert.equal(daysUntil('2026-12-18', TODAY), -1);
  assert.equal(isValidIsoDate('2026-02-31'), false);
  assert.equal(isValidIsoDate('19/12/2026'), false);
  assert.equal(isValidIsoDate('2026-12-19'), true);
});

test('les lots sont triés par péremption la plus proche', () => {
  assert.deepEqual(sortLotsByExpiry(lots).map((lot) => lot.numeroLot), ['C', 'A', 'B', 'X']);
});

test('un lot périmé ne compte pas dans la quantité disponible', () => {
  assert.equal(availableQuantity(1, lots, TODAY), 110);
});

test('sortie : la péremption la plus proche sort en premier', () => {
  const plan = planExit(1, 15, lots, TODAY);
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.allocations.map((a) => [a.numeroLot, a.quantite]), [['A', 10], ['B', 5]]);
});

test('sortie : une quantité supérieure au disponible est refusée', () => {
  const plan = planExit(1, 111, lots, TODAY);
  assert.equal(plan.ok, false);
  assert.match(plan.error, /supérieure au stock disponible \(110\)/);
});

test('sortie : on peut sortir exactement tout le disponible', () => {
  const plan = planExit(1, 110, lots, TODAY);
  assert.equal(plan.ok, true);
  assert.equal(plan.allocations.reduce((sum, a) => sum + a.quantite, 0), 110);
});

test('sortie : quantités invalides refusées (zéro, négatif, décimal, texte, vide)', () => {
  for (const bad of [0, -5, 1.5, 'abc', '', null, undefined]) {
    assert.equal(planExit(1, bad, lots, TODAY).ok, false, `la valeur ${String(bad)} devrait être refusée`);
  }
});

test('sortie : un produit sans lot utilisable est refusé', () => {
  assert.equal(planExit(99, 1, lots, TODAY).ok, false);
});

test('appliquer une sortie ne modifie pas la liste d’origine', () => {
  const plan = planExit(1, 15, lots, TODAY);
  const updated = applyAllocations(lots, plan.allocations);
  assert.equal(lots.find((lot) => lot.id === 2).quantite, 10);
  assert.equal(updated.find((lot) => lot.id === 2).quantite, 0);
  assert.equal(updated.find((lot) => lot.id === 1).quantite, 95);
});

test('états : lot valide, proche, périmé', () => {
  assert.equal(lotStatus({ datePeremption: '2027-06-01' }, TODAY).code, 'ok');
  assert.equal(lotStatus({ datePeremption: '2027-01-19' }, TODAY).code, 'ok', '31 jours restants');
  assert.equal(lotStatus({ datePeremption: '2027-01-18' }, TODAY).code, 'proche', '30 jours restants : limite incluse');
  assert.equal(lotStatus({ datePeremption: '2026-12-19' }, TODAY).code, 'proche', 'périme aujourd’hui : encore utilisable');
  assert.equal(lotStatus({ datePeremption: '2026-12-18' }, TODAY).code, 'perime');
  assert.equal(lotStatus({ datePeremption: '2027-01-18', quantite: 0 }, TODAY).code, 'epuise', 'lot vidé');
});

test('états : rupture, stock bas, péremption proche, disponible', () => {
  assert.equal(productStatus(paracetamol, [], TODAY).code, 'rupture');
  assert.equal(productStatus(paracetamol, [lots[2]], TODAY).code, 'rupture', 'seul un lot périmé');
  assert.equal(productStatus(paracetamol, [{ ...lots[0], quantite: 50 }], TODAY).code, 'bas', 'égal au seuil');
  assert.equal(productStatus(paracetamol, [{ ...lots[0], quantite: 51 }], TODAY).code, 'ok');
  assert.equal(productStatus(paracetamol, [{ ...lots[0], quantite: 500, datePeremption: '2027-01-10' }], TODAY).code, 'proche');
});

test('entrée : champs obligatoires et valeurs invalides', () => {
  const ok = { produitId: '1', numeroLot: 'N1', quantite: '20', datePeremption: '2027-05-05' };
  assert.equal(validateEntry(ok, [paracetamol], lots, TODAY).ok, true);
  assert.equal(validateEntry({ ...ok, produitId: '' }, [paracetamol], lots, TODAY).ok, false);
  assert.equal(validateEntry({ ...ok, numeroLot: '   ' }, [paracetamol], lots, TODAY).ok, false);
  assert.equal(validateEntry({ ...ok, quantite: '0' }, [paracetamol], lots, TODAY).ok, false);
  assert.equal(validateEntry({ ...ok, quantite: '2.5' }, [paracetamol], lots, TODAY).ok, false);
  assert.equal(validateEntry({ ...ok, datePeremption: '' }, [paracetamol], lots, TODAY).ok, false);
  assert.equal(validateEntry({ ...ok, datePeremption: '2026-12-18' }, [paracetamol], lots, TODAY).ok, false, 'lot déjà périmé');
  assert.equal(validateEntry({ ...ok, numeroLot: 'a', datePeremption: '2030-01-01' }, [paracetamol], lots, TODAY).ok, false, 'même lot, autre date');
});

test('entrée : même lot = quantité ajoutée, nouveau lot = nouvelle ligne', () => {
  const merged = applyEntry(lots, { produitId: 1, numeroLot: 'a', quantite: 5, datePeremption: '2027-01-15' }, 10);
  assert.equal(merged.lots.length, lots.length);
  assert.equal(merged.lot.quantite, 15);

  const created = applyEntry(lots, { produitId: 1, numeroLot: 'NEW', quantite: 5, datePeremption: '2028-01-01' }, 10);
  assert.equal(created.lots.length, lots.length + 1);
  assert.equal(created.lot.id, 10);
});

test('magasin : une sortie met à jour le stock et le journal', () => {
  resetStore(TODAY);
  const before = availableQuantity(1, getLots(), TODAY);
  const result = recordExit({ produitId: 1, quantite: 20, motif: 'Délivrance : ORD-1', utilisateur: 'Test', today: TODAY, now: new Date('2026-12-19T10:00:00Z') });
  assert.equal(result.ok, true);
  assert.equal(availableQuantity(1, getLots(), TODAY), before - 20);

  const movements = getMovements();
  assert.deepEqual(movements.map((m) => [m.type, m.numeroLot, m.quantite]), [['Sortie', 'PCM-2405', 8], ['Sortie', 'PCM-2301', 12]]);
  assert.equal(movements[0].date, '2026-12-19 10:00');
  assert.equal(getStockJournal().length, 2);
});

test('magasin : sortie refusée sans motif ou au-delà du stock, rien n’est modifié', () => {
  resetStore(TODAY);
  const snapshot = JSON.stringify(getLots());
  assert.equal(recordExit({ produitId: 1, quantite: 5, motif: '  ', utilisateur: 'T', today: TODAY }).ok, false);
  assert.equal(recordExit({ produitId: 1, quantite: 100000, motif: 'x', utilisateur: 'T', today: TODAY }).ok, false);
  assert.equal(recordExit({ produitId: 4, quantite: 1, motif: 'x', utilisateur: 'T', today: TODAY }).ok, false, 'sérum : seul lot périmé');
  assert.equal(JSON.stringify(getLots()), snapshot);
  assert.equal(getMovements().length, 0);
});

test('magasin : une entrée augmente le stock et apparaît dans l’historique', () => {
  resetStore(TODAY);
  const result = recordEntry({ produitId: 3, numeroLot: 'IBU-NEW', quantite: 40, datePeremption: '2028-01-01', utilisateur: 'T', today: TODAY });
  assert.equal(result.ok, true);
  assert.equal(availableQuantity(3, getLots(), TODAY), 190);
  assert.equal(getMovements()[0].type, 'Entrée');
});

test('le catalogue de démonstration est cohérent', () => {
  assert.equal(new Set(products.map((p) => p.reference)).size, products.length, 'références uniques');
  resetStore(TODAY);
  assert.ok(getLots().every((lot) => products.some((p) => p.id === lot.produitId)), 'chaque lot a un produit');
});

test('quantité saisie : seulement des chiffres, entre 1 et la limite', () => {
  assert.equal(parseQuantity('25'), 25);
  assert.equal(parseQuantity(' 25 '), 25);
  assert.equal(parseQuantity(7), 7);
  assert.equal(parseQuantity(String(MAX_QUANTITY)), MAX_QUANTITY);
  for (const bad of ['0', '-3', '2.5', '2,5', '1e2', '0x10', '+5', 'abc', '', '   ', null, undefined, NaN, Infinity, 1.5, String(MAX_QUANTITY + 1), '99999999999999999999']) {
    assert.equal(parseQuantity(bad), null, `la valeur ${String(bad)} devrait être refusée`);
  }
});

test('entrée : quantité en notation scientifique, énorme ou numéro de lot trop long refusés', () => {
  const ok = { produitId: '1', numeroLot: 'N1', quantite: '20', datePeremption: '2027-05-05' };
  assert.equal(validateEntry({ ...ok, quantite: '1e2' }, [paracetamol], lots, TODAY).ok, false);
  assert.equal(validateEntry({ ...ok, quantite: '100001' }, [paracetamol], lots, TODAY).ok, false);
  assert.equal(validateEntry({ ...ok, numeroLot: 'L'.repeat(41) }, [paracetamol], lots, TODAY).ok, false);
  assert.equal(validateEntry({ ...ok, numeroLot: 'L'.repeat(40) }, [paracetamol], lots, TODAY).ok, true);
  assert.equal(validateEntry({ ...ok, datePeremption: '2027-13-01' }, [paracetamol], lots, TODAY).ok, false, 'mois impossible');
  assert.equal(validateEntry({ ...ok, datePeremption: '2027-02-30' }, [paracetamol], lots, TODAY).ok, false, 'jour impossible');
  assert.equal(validateEntry({ ...ok, produitId: '999' }, [paracetamol], lots, TODAY).ok, false, 'produit inconnu');
});

test('sortie : quantité en notation scientifique refusée, un lot qui expire aujourd’hui reste utilisable', () => {
  assert.equal(planExit(1, '1e2', lots, TODAY).ok, false);
  const expiringToday = [{ id: 9, produitId: 5, numeroLot: 'T', quantite: 4, datePeremption: TODAY }];
  assert.equal(planExit(5, 4, expiringToday, TODAY).ok, true);
});

test('magasin : un motif trop long est refusé et rien n’est modifié', () => {
  resetStore();
  const before = JSON.stringify(getLots());
  const result = recordExit({ produitId: 1, quantite: 1, motif: 'x'.repeat(201), utilisateur: 'T', today: TODAY });
  assert.equal(result.ok, false);
  assert.equal(JSON.stringify(getLots()), before);
});
