// Tests du mode API (api.js) avec un FAUX serveur : aucune vraie connexion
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

// ----- faux serveur -----
const journal = [];
let panne = false;
const reponses = {
  'GET /patients': () => ({ data: [{ id: 1, code: 'PAT-00001', nom: 'Diallo', prenom: 'Mariama', date_naissance: '1994-03-12T00:00:00.000Z', sexe: 'F', telephone: '622 10 20 30', adresse: 'Mamou', groupe_sanguin: 'O+' }] }),
  'GET /rendez-vous': () => [{ id: 7, patient_id: 1, medecin_id: 5, date_rendez_vous: '2026-12-20T00:00:00.000Z', heure: '09:00:00', statut: 'confirme', motif: 'Contrôle', patient_nom: 'Diallo', patient_prenom: 'Mariama', medecin_nom: 'Condé' },
    { id: 8, patient_id: 2, medecin_id: 5, date_rendez_vous: '2027-01-11', heure: '10:00', statut: 'Annulé', motif: 'X', motif_annulation: 'Absent', patient_nom: 'Barry', patient_prenom: 'Ibrahima', medecin_nom: 'Condé' }],
  'GET /consultations': () => [{ id: 3, rendez_vous_id: 7, patient_id: 1, medecin_id: 5, date_consultation: '2026-12-14', motif: 'Fièvre', observations: 'T 39', diagnostic: 'Paludisme', patient_nom: 'Diallo', medecin_nom: 'Condé' }],
  'POST /patients': () => ({ id: 2 }),
  'POST /rendez-vous': () => ({ id: 9 }),
  'PATCH /rendez-vous/9/confirmer': () => ({}),
  'PATCH /rendez-vous/7/annuler': () => ({}),
  'POST /rendez-vous/7/demande-annulation': () => ({}),
  'POST /rendez-vous/7/valider-annulation': () => ({}),
  'POST /rendez-vous/7/refuser-annulation': () => ({}),
  'POST /consultations': () => ({ id: 4 })
};
globalThis.fetch = async (url, opts = {}) => {
  if (panne) throw new TypeError('fetch failed');
  const u = new URL(url);
  const chemin = u.pathname.replace(/^\/api/, '');
  const cle = `${opts.method || 'GET'} ${chemin}`;
  journal.push({ cle, entetes: opts.headers, corps: opts.body ? JSON.parse(opts.body) : undefined, url });
  if (cle === 'GET /medecins' && !globalThis.medecinsPrets) return { ok: false, status: 404, json: async () => ({ message: 'Introuvable' }) };
  if (cle === 'GET /medecins') return { ok: true, status: 200, json: async () => ({ medecins: [{ id: 5, matricule: 'MED-005', nom_complet: 'Mohamed Condé', specialite: 'Généraliste', services: ['Médecine générale'] }] }) };
  if (cle === 'POST /consultations' && globalThis.refus) return { ok: false, status: 422, json: async () => ({ message: 'Rendez-vous non confirmé.' }) };
  if (cle === 'POST /patients' && globalThis.refus) return { ok: false, status: 400, json: async () => ({ message: 'Validation', details: ['Le champ « nom » est obligatoire.'] }) };
  const f = reponses[cle];
  if (!f) return { ok: false, status: 404, json: async () => ({ error: 'Route inconnue ' + cle }) };
  return { ok: true, status: 200, json: async () => f() };
};
const attendre = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const appels = (cle) => journal.filter((j) => j.cle === cle);

const API = await import('../src/services/api-medical.js');
const S = await import('../src/services/donnees-demo.js');
const { renderPatientsPage } = await import('../src/modules/patients/patients.js');
const { renderRendezVousPage } = await import('../src/modules/rendez-vous/rendez-vous.js');
const { renderConsultationsPage } = await import('../src/modules/consultations/consultations.js');
const user = (role, extra = {}) => ({ name: 'T', login: role, role, ...extra });

/* ----- traduction des champs ----- */
test('mode API actif seulement si clinicApi = 1', () => assert.equal(API.apiActive(), true));
test('patient : snake_case vers noms des pages', () => {
  const p = API.depuisPatient({ id: 1, nom: 'A', prenom: 'B', date_naissance: '1994-03-12T00:00:00.000Z', telephone: '1', adresse: 'x', groupe_sanguin: 'O+', sexe: 'F' });
  assert.deepEqual([p.dn, p.tel, p.adr, p.gs], ['1994-03-12', '1', 'x', 'O+']);
});
test('patient : envoi au serveur en snake_case, vide devient null', () => {
  const c = API.versPatient({ nom: 'A', prenom: 'B', dn: '2000-01-01', sexe: 'M', tel: '', adr: 'x', gs: 'A+' });
  assert.deepEqual(c, { nom: 'A', prenom: 'B', date_naissance: '2000-01-01', sexe: 'M', telephone: null, adresse: 'x', groupe_sanguin: 'A+' });
});
test('rendez-vous : date ISO, heure HH:MM:SS et statut sans accent', () => {
  const r = API.depuisRdv({ id: 1, date_rendez_vous: '2027-01-10T00:00:00.000Z', heure: '09:00:00', statut: 'confirme', patient_id: 1, medecin_id: 2 });
  assert.deepEqual([r.date, r.heure, r.statut, r.pat, r.med], ['2027-01-10', '09:00', 'Confirmé', 1, 2]);
});
test('rendez-vous : motif_annulation devient ann.mot', () => {
  assert.equal(API.depuisRdv({ id: 1, statut: 'Annulé', motif_annulation: 'Absent' }).ann.mot, 'Absent');
  assert.equal(API.depuisRdv({ id: 1, statut: 'Confirmé' }).ann, null);
});
test('consultation : champs du serveur vers ceux des pages', () => {
  const c = API.depuisConsultation({ id: 1, rendez_vous_id: 7, patient_id: 1, medecin_id: 5, observations: 'o', diagnostic: 'd' });
  assert.deepEqual([c.rdv, c.pat, c.med, c.obs, c.diag], [7, 1, 5, 'o', 'd']);
});
test('extraire accepte un tableau ou {data}, {donnees}, {items}', () => {
  assert.deepEqual(API.extraire([1]), [1]);
  assert.deepEqual(API.extraire({ data: [2] }), [2]);
  assert.deepEqual(API.extraire({ donnees: [3] }), [3]);
  assert.deepEqual(API.extraire({ items: [4] }), [4]);
  assert.deepEqual(API.extraire(null), []);
});

/* ----- requêtes ----- */
test('le jeton est envoyé dans Authorization: Bearer', async () => {
  await API.requete('GET', '/patients');
  assert.equal(journal.at(-1).entetes.Authorization, 'Bearer jeton-test');
});
test('erreur du serveur : on affiche message, ou error, plus les details', async () => {
  await assert.rejects(API.requete('GET', '/nimporte'), /Route inconnue/);
  globalThis.refus = true;
  await assert.rejects(API.requete('POST', '/patients', {}), /Validation.*« nom » est obligatoire/);
  globalThis.refus = false;
});
test('serveur éteint : message clair', async () => {
  panne = true;
  await assert.rejects(API.requete('GET', '/patients'), /serveur ne répond pas/);
  panne = false;
});

/* ----- chargement ----- */
test('synchroniser remplit D, retire la démo, déduit les médecins, tolère /medecins absent', async () => {
  const erreur = await API.synchroniser(['patients', 'rdv', 'consultations']);
  assert.equal(erreur, null);
  assert.equal(S.D.patient.find((p) => p.id === 1).code, 'PAT-00001');
  assert.equal(S.D.rdv.length, 2);
  assert.equal(S.D.rdv[0].heure, '09:00');
  assert.equal(S.D.consult[0].diag, 'Paludisme');
  assert.equal(S.D.ordo.length, 0, 'ordonnances de démo retirées');
  assert.equal(S.nomMedecin(5), 'Dr Condé');
  assert.ok(S.D.patient.some((p) => p.id === 2 && p.nom === 'Barry'), 'patient 2 déduit du rendez-vous');
});
test('synchroniser renvoie un message si tout échoue', async () => {
  panne = true;
  const e = await API.synchroniser(['patients']);
  panne = false;
  assert.match(e, /serveur ne répond pas/);
});

/* ----- écriture ----- */
test('réception : crée le rendez-vous puis le confirme', async () => {
  journal.length = 0;
  await API.ecrire.rdv(0, { pat: 1, med: 5, date: '2027-02-01', heure: '08:00', motif: 'M' }, { role: 'accueil' });
  const post = appels('POST /rendez-vous')[0];
  assert.deepEqual(post.corps, { medecin_id: 5, date_rendez_vous: '2027-02-01', heure: '08:00', motif: 'M', patient_id: 1 });
  assert.equal(appels('PATCH /rendez-vous/9/confirmer').length, 1);
});
test('patient : le rendez-vous est pour lui et n’est pas confirmé', async () => {
  journal.length = 0;
  await API.ecrire.rdv(0, { med: 5, date: '2027-02-01', heure: '08:00', motif: 'M' }, { role: 'pat', pat: 4 });
  assert.equal(appels('POST /rendez-vous')[0].corps.patient_id, 4);
  assert.equal(appels('PATCH /rendez-vous/9/confirmer').length, 0);
});
test('annulation : PATCH annuler avec motif_annulation', async () => {
  journal.length = 0;
  await API.ecrire.annuler(7, 'direct', 'Médecin absent');
  assert.deepEqual(appels('PATCH /rendez-vous/7/annuler')[0].corps, { motif_annulation: 'Médecin absent' });
});
test('demande d’annulation, validation, refus : routes du serveur', async () => {
  journal.length = 0;
  await API.ecrire.annuler(7, 'demande', 'Voyage');
  assert.deepEqual(appels('POST /rendez-vous/7/demande-annulation')[0].corps, { motif: 'Voyage' });
  await API.ecrire.valider(7);
  assert.equal(appels('POST /rendez-vous/7/valider-annulation').length, 1);
  await API.ecrire.refuser(7, 'Délai dépassé');
  assert.deepEqual(appels('POST /rendez-vous/7/refuser-annulation')[0].corps, { motif: 'Délai dépassé' });
});
test('consultation : la date n’est pas envoyée', async () => {
  journal.length = 0;
  await API.ecrire.consultation({ rdv: 7, date: '2026-12-22', motif: 'm', obs: 'o', diag: 'd' });
  assert.deepEqual(appels('POST /consultations')[0].corps, { rendez_vous_id: 7, motif: 'm', observations: 'o', diagnostic: 'd' });
});

/* ----- pages complètes en mode API ----- */
test('page patients : charge le serveur puis affiche', async () => {
  document.body.innerHTML = renderPatientsPage(user('Réception'));
  await attendre(80);
  assert.ok(document.body.innerHTML.includes('PAT-00001'));
});
test('page patients : « Enregistrer » envoie un POST en snake_case', async () => {
  journal.length = 0;
  document.querySelector('[data-act="nouveau"]').click();
  const v = { nom: 'Bah', prenom: 'Ahmadou', dn: '2000-01-01', tel: '622000000', adr: 'Mamou' };
  for (const [k, val] of Object.entries(v)) document.querySelector(`.ov [data-f="${k}"]`).value = val;
  document.querySelector('.ov [data-act="enregistrer"]').click();
  await attendre(80);
  const post = appels('POST /patients')[0];
  assert.equal(post.corps.date_naissance, '2000-01-01');
  assert.equal(post.corps.nom, 'Bah');
  assert.equal(document.querySelectorAll('.ov.med').length, 0, 'fenêtre fermée');
});
test('page patients : erreur du serveur affichée dans une fenêtre', async () => {
  globalThis.refus = true;
  document.querySelector('[data-act="nouveau"]').click();
  const v = { nom: 'X', prenom: 'Y', dn: '2000-01-01', tel: '622000000', adr: 'M' };
  for (const [k, val] of Object.entries(v)) document.querySelector(`.ov [data-f="${k}"]`).value = val;
  document.querySelector('.ov [data-act="enregistrer"]').click();
  await attendre(80);
  globalThis.refus = false;
  assert.match([...document.querySelectorAll('.ov')].at(-1).textContent, /Validation/);
  document.querySelectorAll('.ov').forEach((e) => e.remove());
});
test('page rendez-vous (réception) : affiche les rendez-vous du serveur', async () => {
  document.body.innerHTML = renderRendezVousPage(user('Réception'));
  await attendre(80);
  const t = document.body.textContent;
  assert.ok(t.includes('Diallo') && t.includes('Dr Condé') && t.includes('Confirmé'));
});
test('page rendez-vous : le patient envoie une demande d’annulation au serveur', async () => {
  document.body.innerHTML = renderRendezVousPage(user('Patient', { patientId: 1 }));
  await attendre(80);
  const bouton = document.querySelector('[data-act="demander"]');
  assert.ok(bouton, 'bouton visible pour un rendez-vous confirmé');
  journal.length = 0;
  bouton.click();
  document.querySelector('.ov [data-f="mot"]').value = 'Voyage';
  document.querySelector('.ov [data-act="confirmer-annulation"]').click();
  await attendre(80);
  assert.ok(journal.some((j) => /^POST \/rendez-vous\/\d+\/demande-annulation$/.test(j.cle) && j.corps.motif === 'Voyage'));
  document.querySelectorAll('.ov').forEach((e) => e.remove());
});
test('page consultations (médecin) : liste du serveur et refus 422 affiché', async () => {
  document.body.innerHTML = renderConsultationsPage(user('Médecin', { medecinId: 5 }));
  await attendre(80);
  assert.ok(document.body.textContent.includes('Paludisme'));
  globalThis.refus = true;
  document.querySelector('[data-act="nouveau"]').click();
  for (const k of ['motif', 'obs', 'diag']) document.querySelector(`.ov [data-f="${k}"]`).value = 'x';
  document.querySelector('.ov [data-f="date"]').value = '2026-12-22';
  document.querySelector('.ov [data-act="enregistrer"]').click();
  await attendre(80);
  globalThis.refus = false;
  assert.match([...document.querySelectorAll('.ov')].at(-1).textContent, /non confirmé/);
});

/* ----- nouveautés : route /medecins de Sory, jeton de la vraie connexion ----- */
test('extraire trouve la liste dans { medecins: [...] } ou dans n’importe quelle clé', () => {
  assert.deepEqual(API.extraire({ medecins: [1] }), [1]);
  assert.deepEqual(API.extraire({ total: 2, autre: [9] }), [9]);
});
test('médecin : nom_complet devient le nom affiché, sans pagination', async () => {
  globalThis.medecinsPrets = true;
  journal.length = 0;
  await API.synchroniser(['rdv']);
  globalThis.medecinsPrets = false;
  assert.equal(S.nomMedecin(5), 'Dr Mohamed Condé');
  assert.equal(S.D.medecin.find((m) => m.id === 5).mat, 'MED-005');
  assert.ok(!journal.find((j) => j.cle === 'GET /medecins').url.includes('page='));
});
test('le jeton est trouvé dans clinicUser.token ou une clé courante', () => {
  sessionStorage.clear();
  assert.equal(API.jeton(), null);
  sessionStorage.setItem('clinicUser', JSON.stringify({ name: 'x', token: 'abc' }));
  assert.equal(API.jeton(), 'abc');
  sessionStorage.clear();
  localStorage.setItem('token', 'ldef');
  assert.equal(API.jeton(), 'ldef');
  localStorage.removeItem('token');
  sessionStorage.setItem('clinicToken', 'jeton-test');
});
test('bandeau « pas encore relié au serveur » seulement en mode API', () => {
  assert.match(API.bandeauApi(), /pas encore reliée/);
  localStorage.removeItem('clinicApi');
  assert.equal(API.bandeauApi(), '');
  localStorage.setItem('clinicApi', '1');
});

// Réponses réelles du serveur (relevées sur le backend de main, 24/12/2026)
test('vraies réponses du serveur : patients { patients, pagination } et rendez-vous { rendezVous, pagination }', () => {
  const rep = { patients: [{ id: 1, identifiant: 'PAT-0001', nom: 'Bah', prenom: 'Mariama', date_naissance: '1995-04-12', sexe: 'F', telephone: '620100001', adresse: 'Mamou', dossier_id: 1, groupe_sanguin: 'O+' }], pagination: { page: 1, limite: 20, total: 1 } };
  const p = API.extraire(rep).map(API.depuisPatient)[0];
  assert.equal(p.code, 'PAT-0001');
  assert.equal(p.dn, '1995-04-12');
  assert.equal(p.gs, 'O+');
  const rdv = { rendezVous: [{ id: 3, patient_id: 3, medecin_id: 2, motif: 'Vaccination', date_rendez_vous: '2027-01-14', heure: '08:30', statut: 'Annulé', motif_annulation: 'Patient indisponible', annule_par: 5, patient_identifiant: 'PAT-0003', patient_nom: 'Barry', patient_prenom: 'Aissatou', medecin_nom: 'Dr Fatoumata Camara' }], pagination: { page: 1, limite: 20, total: 1 } };
  const lst = API.extraire(rdv);
  assert.equal(lst.length, 1);
  const r = API.depuisRdv(lst[0]);
  assert.equal(r.statut, 'Annulé');
  assert.equal(r.ann.mot, 'Patient indisponible');
  assert.equal(r.med, 2);
});

test('rendez-vous annulé par un médecin : le rôle et la reprogrammation viennent du serveur', () => {
  const a = API.depuisRdv({ id: 3, patient_id: 3, medecin_id: 2, date_rendez_vous: '2027-01-14', heure: '08:30', statut: 'Annulé', motif_annulation: 'Absent', role_annulation: 'Médecin' });
  assert.equal(S.annuleParMedecin(a), true);
  const b = API.depuisRdv({ id: 9, patient_id: 3, medecin_id: 2, date_rendez_vous: '2027-01-20', heure: '08:30', statut: 'Confirmé', rendez_vous_remplace_id: 3 });
  assert.equal(b.rep, 3);
  const c = API.depuisRdv({ id: 4, patient_id: 1, medecin_id: 2, date_rendez_vous: '2027-01-21', heure: '08:30', statut: 'Annulé', motif_annulation: 'x', role_annulation: 'Personnel d’accueil' });
  assert.equal(S.annuleParMedecin(c), false);
});