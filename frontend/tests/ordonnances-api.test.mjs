// Tests de la page Ordonnances en mode API (faux serveur : aucune vraie connexion)
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.localStorage = dom.window.localStorage;
localStorage.setItem('clinicApi', '1');
sessionStorage.setItem('clinicToken', 'jeton-test');

// ----- faux serveur (ordonnances, produits, consultations du médecin) -----
const journal = [];
const reponses = {
  'GET /consultations': () => [{ id: 3, rendez_vous_id: 7, patient_id: 1, medecin_id: 5, date_consultation: '2026-12-14', motif: 'Fièvre', observations: 'T 39', diagnostic: 'Paludisme', patient_nom: 'Diallo', medecin_nom: 'Condé' }],
  // la liste ne contient PAS les lignes ; elles viennent de GET /ordonnances/:id
  'GET /ordonnances': () => ({ ordonnances: [{ id: 5, consultation_id: 3, date_ordonnance: '2026-12-14', patient_id: 1, medecin_id: 5, patient_identifiant: 'PAT-00001', patient_nom: 'Diallo', patient_prenom: 'Mariama', medecin_nom: 'Mohamed Condé', delivree: globalThis.ordoDelivree ? 1 : 0 }], pagination: { page: 1, limite: 100, total: 1 } }),
  'GET /ordonnances/5': () => ({ id: 5, consultation_id: 3, date_ordonnance: '2026-12-14', patient_id: 1, medecin_id: 5, patient_nom: 'Diallo', medecin_nom: 'Mohamed Condé', delivree: globalThis.ordoDelivree ? 1 : 0, lignes: [{ id: 1, produit_id: 2, designation: 'Paracétamol 500 mg', duree: '3 jours', quantite: 9 }] }),
  'GET /produits': () => [{ id: 2, reference: 'PAR-500', nom: 'Paracétamol 500 mg', categorie: 'Antalgique', seuil_alerte: 50, quantite_disponible: 35 }],
  'POST /ordonnances': () => ({ id: 6 }),
  'POST /ordonnances/5/delivrer': () => { globalThis.ordoDelivree = true; return { delivree: 1, message: 'Ordonnance délivrée.' }; }
};
globalThis.fetch = async (url, opts = {}) => {
  const u = new URL(url);
  const chemin = u.pathname.replace(/^\/api/, '');
  const cle = `${opts.method || 'GET'} ${chemin}`;
  journal.push({ cle, corps: opts.body ? JSON.parse(opts.body) : undefined });
  const f = reponses[cle];
  if (!f) return { ok: false, status: 404, json: async () => ({ message: 'Introuvable' }) };
  return { ok: true, status: 200, json: async () => f() };
};
const attendre = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const appels = (cle) => journal.filter((j) => j.cle === cle);

const API = await import('../src/services/api-medical.js');
const { renderOrdonnancesPage } = await import('../src/modules/ordonnances/ordonnances.js');
const user = (role, extra = {}) => ({ name: 'T', login: role, role, ...extra });

/* ----- ordonnances : liste, détail, création, délivrance par le serveur ----- */
test('ordonnance / produit : champs du serveur vers ceux des pages', () => {
  const o = API.depuisOrdonnance({ id: 5, consultation_id: 3, date_ordonnance: '2026-12-14', delivree: 1 });
  assert.deepEqual([o.id, o.cons, o.date, o.delivree, o.detailCharge, o.lignes.length], [5, 3, '2026-12-14', true, false, 0]);
  const avec = API.depuisOrdonnance({ id: 5, consultation_id: 3, delivree: 0, lignes: [{ produit_id: 2, quantite: 9, duree: null, designation: 'Para' }] });
  assert.deepEqual([avec.delivree, avec.detailCharge, avec.lignes[0].prod, avec.lignes[0].qte, avec.lignes[0].duree], [false, true, 2, 9, '—']);
  assert.equal(API.depuisProduit({ id: 2, nom: 'Para', quantite_disponible: '35' }).stock, 35);
  assert.equal(API.depuisProduit({ id: 2, nom: 'Para' }).stock, null, 'stock inconnu : pas de faux chiffre');
});
test('ordonnance : envoi au serveur avec consultation_id et lignes', async () => {
  journal.length = 0;
  await API.ecrire.ordonnance({ cons: 3, prod: 2, qte: '9', duree: '3 jours', prod2: 4, qte2: '', duree2: '' });
  assert.deepEqual(appels('POST /ordonnances')[0].corps, { consultation_id: 3, lignes: [{ produit_id: 2, quantite: 9, duree: '3 jours' }, { produit_id: 4, quantite: 1, duree: null }] });
});
test('page ordonnances (pharmacie) : liste, détail avec stock, délivrance par le serveur seulement', async () => {
  globalThis.ordoDelivree = false; journal.length = 0;
  document.body.innerHTML = renderOrdonnancesPage(user('Responsable de pharmacie'));
  await attendre(100);
  const t = document.body.textContent;
  assert.ok(t.includes('ORD-5') && t.includes('Diallo') && t.includes('Mohamed Condé') && t.includes('À préparer'));
  assert.equal(appels('GET /consultations').length, 0, 'le pharmacien ne demande pas les consultations');
  assert.ok(!t.includes('pas encore reliée'), 'plus de bandeau « pas reliée »');
  document.querySelector('tr[data-act="detail"]').click();
  await attendre(60);
  assert.equal(appels('GET /ordonnances/5').length, 1, 'les lignes sont demandées à l’ouverture');
  const fenetre = [...document.querySelectorAll('.ov')].at(-1).textContent;
  assert.ok(fenetre.includes('Paracétamol 500 mg') && fenetre.includes('Stock : 35'));
  const bouton = document.querySelector('.ov [data-act="delivrer"]');
  bouton.click();
  assert.equal(bouton.disabled, true);
  await attendre(100);
  assert.equal(appels('POST /ordonnances/5/delivrer').length, 1);
  assert.equal(appels('POST /stock/sorties').length, 0, 'la page ne fait aucune sortie de stock elle-même');
  assert.ok(document.body.textContent.includes('Sortie enregistrée'), 'le serveur dit : délivrée');
  document.querySelectorAll('.ov').forEach((e) => e.remove());
});
test('page ordonnances (médecin) : prescrire envoie POST /ordonnances', async () => {
  globalThis.ordoDelivree = false; journal.length = 0;
  document.body.innerHTML = renderOrdonnancesPage(user('Médecin', { medecinId: 5 }));
  await attendre(100);
  document.querySelector('[data-act="nouveau"]').click();
  const f = (k, v) => { document.querySelector(`.ov [data-f="${k}"]`).value = v; };
  f('cons', '3'); f('prod', '2'); f('duree', '3 jours'); f('qte', '9');
  document.querySelector('.ov [data-act="enregistrer"]').click();
  await attendre(100);
  assert.deepEqual(appels('POST /ordonnances')[0].corps, { consultation_id: 3, lignes: [{ produit_id: 2, quantite: 9, duree: '3 jours' }] });
  assert.equal(document.querySelectorAll('.ov.med').length, 0, 'fenêtre fermée');
});
test('page ordonnances (médecin) : une quantité hors limites est refusée avant l’envoi', async () => {
  journal.length = 0;
  document.querySelector('[data-act="nouveau"]').click();
  const f = (k, v) => { document.querySelector(`.ov [data-f="${k}"]`).value = v; };
  f('cons', '3'); f('prod', '2'); f('duree', '3 jours'); f('qte', '5000');
  document.querySelector('.ov [data-act="enregistrer"]').click();
  await attendre(60);
  assert.equal(appels('POST /ordonnances').length, 0);
  assert.match([...document.querySelectorAll('.ov')].at(-1).textContent, /entre 1 et 1000/);
  document.querySelectorAll('.ov').forEach((e) => e.remove());
});
