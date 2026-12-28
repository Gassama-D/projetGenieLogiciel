// Mode API : jamais de données de démonstration ni d'écriture simulée quand le serveur répond par une erreur.
import './faux-navigateur.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const stockage = new Map([['clinicApi', '1']]);
globalThis.localStorage = { getItem: (cle) => stockage.get(cle) ?? null, setItem: (cle, valeur) => stockage.set(cle, String(valeur)), removeItem: (cle) => stockage.delete(cle) };

let reponse = () => ({ status: 500, body: { message: 'Erreur interne du serveur.' } });
const appels = [];
globalThis.fetch = async (url, options = {}) => {
  appels.push({ url: String(url), method: options.method || 'GET' });
  if (reponse === 'reseau') throw new TypeError('fetch failed');
  const { status, body } = reponse(String(url), options);
  return { ok: status < 400, status, json: async () => body };
};

const stocks = await import('../../frontend/src/modules/stocks/stock-data.js');
const materiel = await import('../../frontend/src/modules/materiel/materiel-data.js');

test('mode API : aucune donnée de démonstration avant la réponse du serveur', () => {
  assert.equal(stocks.products.length, 0);
  assert.equal(stocks.getLots().length, 0);
  assert.equal(materiel.getMateriel().length, 0);
});

for (const status of [401, 403, 500]) {
  test(`mode API : erreur ${status} sur le stock → erreur affichée, aucune donnée de démonstration`, async () => {
    reponse = () => ({ status, body: { message: 'refusé' } });
    const change = await stocks.syncInventoryFromApi({ force: true });
    assert.equal(change, true, 'la page doit être redessinée pour afficher l’erreur');
    assert.match(stocks.getInventoryError(), new RegExp(`erreur ${status}`));
    assert.equal(stocks.products.length, 0);
    assert.equal(stocks.getLots().length, 0);
    assert.equal(stocks.getMovements().length, 0);
  });

  test(`mode API : erreur ${status} sur le matériel → erreur affichée, aucune donnée de démonstration`, async () => {
    reponse = () => ({ status, body: { message: 'refusé' } });
    await materiel.syncMaterielFromApi({ force: true });
    assert.match(materiel.getMaterielError(), new RegExp(`erreur ${status}`));
    assert.equal(materiel.getMateriel().length, 0);
  });
}

test('mode API : serveur injoignable → erreur affichée, pas de repli local', async () => {
  reponse = 'reseau';
  await stocks.syncInventoryFromApi({ force: true });
  assert.match(stocks.getInventoryError(), /injoignable/);
  assert.equal(stocks.products.length, 0);
});

test('mode API : sans serveur, aucune écriture simulée en local', async () => {
  reponse = 'reseau';
  appels.length = 0;
  const sortie = await stocks.recordExitWithApi({ produitId: 1, quantite: 1, motif: 'Casse', utilisateur: 'Test' });
  assert.equal(sortie.ok, false);
  const entree = await stocks.recordEntryWithApi({ produitId: 1, numeroLot: 'X', quantite: 1, datePeremption: '2099-01-01', utilisateur: 'Test' });
  assert.equal(entree.ok, false);
  const ajout = await materiel.addMaterielWithApi({ nom: 'Scanner', categorie: 'Diagnostic', localisation: 'Salle 1', prochaineMaintenance: '2099-01-01' }, 'Test');
  assert.equal(ajout.ok, false);
  const etat = await materiel.setEtatWithApi(1, 'En panne', 'Test');
  assert.equal(etat.ok, false);
  assert.equal(stocks.getMovements().length, 0);
  assert.equal(materiel.getMateriel().length, 0);
});

test('mode API : quand le serveur répond, les vraies données remplacent tout', async () => {
  reponse = (url) => {
    if (url.endsWith('/produits')) return { status: 200, body: [{ id: 1, reference: 'MED-001', nom: 'Paracétamol', categorie: 'Antalgique', seuil_alerte: 50 }] };
    if (url.endsWith('/lots')) return { status: 200, body: [{ id: 1, produit_id: 1, numero_lot: 'L1', quantite: 10, date_peremption: '2099-01-01' }] };
    return { status: 200, body: { mouvements: [] } };
  };
  assert.equal(await stocks.syncInventoryFromApi({ force: true }), true);
  assert.equal(stocks.getInventoryError(), '');
  assert.deepEqual(stocks.products.map((produit) => produit.nom), ['Paracétamol']);
});
