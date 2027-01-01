import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.FormData = dom.window.FormData;

const calls = [];
let invoice = {
  id: 7, patient_id: 2, patient_identifiant: 'PAT-0002', reference: 'FAC-2027-0007',
  patient_prenom: 'Ibrahima', patient_nom: 'Sow', created_at: '2027-01-01T09:00:00Z',
  montant_total: 5000, montant_paye: 0, montant_engage: 0, statut: 'Impayée',
  lignes: [{ id: 1, produit_id: null, libelle: 'Consultation', quantite: 1, prix_unitaire: 5000 }],
};
let payments = [{ id: 3, facture_id: 7, facture_reference: invoice.reference, montant: 1000, mode: 'Orange Money', statut: 'En attente', created_at: '2027-01-01T09:00:00Z' }];
globalThis.fetch = async (url, options = {}) => {
  const parsed = new URL(url);
  const path = parsed.pathname.replace(/^\/api/, '');
  const method = options.method || 'GET';
  calls.push({ method, path, body: options.body ? JSON.parse(options.body) : null });
  if (method === 'GET' && path === '/facturation') return json({ factures: [invoice] });
  if (method === 'GET' && path === '/facturation/patients') return json({ patients: [{ id: 2, identifiant: 'PAT-0002', nom: 'Sow', prenom: 'Ibrahima' }] });
  if (method === 'GET' && path === '/facturation/produits') return json({ produits: [] });
  if (method === 'GET' && path === '/facturation/7') return json(invoice);
  if (method === 'PUT' && path === '/facturation/7') { invoice = { ...invoice, lignes: JSON.parse(options.body).lignes }; return json(invoice); }
  if (method === 'GET' && path === '/paiements') return json({ paiements: payments });
  if (method === 'POST' && path === '/paiements/3/verifier') { payments = [{ ...payments[0], statut: 'Vérifié' }]; return json({ message: 'ok' }); }
  return { ok: false, status: 404, json: async () => ({ message: `Route de test absente : ${method} ${path}` }) };
};
function json(body) { return { ok: true, status: 200, json: async () => body }; }
const wait = () => new Promise((resolve) => setTimeout(resolve, 0));
const finance = await import('../src/modules/finance/finance.js');
const user = { name: 'Test Finance', role: 'Personnel financier' };

test('finance : modifier une facture envoie PUT avec ses lignes', async () => {
  calls.length = 0;
  document.body.innerHTML = finance.renderFinancePage(user, 'facturation');
  finance.bindFinanceInteractions();
  await finance.syncFinanceFromApi('facturation');
  const edit = document.querySelector('[data-invoice-edit="7"]');
  assert.ok(edit, 'le bouton Modifier est affiché pour le rôle autorisé');
  edit.click();
  await wait(); await wait();
  const quantity = document.querySelector('[data-invoice-line] [name="line_quantity"]');
  assert.equal(quantity.value, '1');
  quantity.value = '2';
  document.querySelector('[data-finance-form="invoice"]').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true }));
  await wait();
  const update = calls.find((call) => call.method === 'PUT' && call.path === '/facturation/7');
  assert.equal(update.body.lignes[0].quantite, 2);
});

test('finance : vérifier un paiement appelle la route protégée et recharge la liste', async () => {
  calls.length = 0;
  document.body.innerHTML = finance.renderFinancePage(user, 'paiements');
  finance.bindFinanceInteractions();
  await finance.syncFinanceFromApi('paiements');
  const button = document.querySelector('[data-payment-verify="3"]');
  assert.ok(button);
  button.click();
  await wait(); await wait();
  assert.ok(calls.some((call) => call.method === 'POST' && call.path === '/paiements/3/verifier'));
  assert.equal(document.querySelector('[data-payment-verify="3"]'), null, 'le paiement traité ne propose plus Vérifier');
  assert.ok(document.querySelector('[data-payment-receipt="3"]'), 'le reçu apparaît après vérification');
});
