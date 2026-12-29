// Corrections de saisie (Ahmadou Bah) : dates jj/mm/aaaa, quantités sans négatif, date de consultation automatique
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.sessionStorage = dom.window.sessionStorage;

const U = await import('../src/modules/medical-commun/ui.js');
const S = await import('../src/services/donnees-demo.js');
const { renderPatientsPage } = await import('../src/modules/patients/patients.js');
const { renderRendezVousPage } = await import('../src/modules/rendez-vous/rendez-vous.js');
const { renderConsultationsPage } = await import('../src/modules/consultations/consultations.js');
const { renderOrdonnancesPage } = await import('../src/modules/ordonnances/ordonnances.js');

const jour = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const saisir = (el, valeur) => { el.value = valeur; el.dispatchEvent(new dom.window.Event('input', { bubbles: true })); };
const fermerTout = () => document.querySelectorAll('.ov').forEach((e) => e.remove());

test('dates : jj/mm/aaaa vers aaaa-mm-jj, dates impossibles refusées', () => {
  assert.equal(U.frVersIso('12/03/1994'), '1994-03-12');
  assert.equal(U.frVersIso('5/3/1994'), '1994-03-05');
  assert.equal(U.frVersIso('1994-03-12'), '1994-03-12');
  assert.equal(U.frVersIso('31/02/2000'), null);
  assert.equal(U.frVersIso('abc'), null);
  assert.equal(U.isoVersFr('1994-03-12T00:00:00.000Z'), '12/03/1994');
});

test('patient : la date de naissance se tape en jj/mm/aaaa et les « / » se mettent tout seuls', () => {
  document.body.innerHTML = renderPatientsPage({ name: 'T', login: 'accueil', role: 'Réception' });
  document.querySelector('[data-act="nouveau"]').click();
  const champ = document.querySelector('.ov [data-f="dn"]');
  assert.equal(champ.type, 'text');
  assert.equal(champ.placeholder, 'jj/mm/aaaa');
  saisir(champ, '05111990');
  assert.equal(champ.value, '05/11/1990');
  const avant = S.D.patient.length;
  for (const k of ['nom', 'prenom', 'tel', 'adr']) document.querySelector(`.ov [data-f="${k}"]`).value = 'Test' + k;
  document.querySelector('.ov [data-act="enregistrer"]').click();
  assert.equal(S.D.patient.length, avant + 1);
  assert.equal(S.D.patient.at(-1).dn, '1990-11-05');
  fermerTout();
});

test('patient : une date de naissance future ou impossible ne crée rien', () => {
  document.body.innerHTML = renderPatientsPage({ name: 'T', login: 'accueil', role: 'Réception' });
  for (const mauvaise of ['01/01/2999', '31/02/2000']) {
    document.querySelector('[data-act="nouveau"]').click();
    for (const k of ['nom', 'prenom', 'tel', 'adr']) document.querySelector(`.ov [data-f="${k}"]`).value = 'X';
    document.querySelector('.ov [data-f="dn"]').value = mauvaise;
    const avant = S.D.patient.length;
    document.querySelector('.ov [data-act="enregistrer"]').click();
    assert.equal(S.D.patient.length, avant, mauvaise);
    fermerTout();
  }
});

test('ordonnance : la quantité ne peut pas être négative (ni décimale)', () => {
  document.body.innerHTML = renderOrdonnancesPage({ name: 'T', login: 'med', role: 'Médecin', medecinId: 1 });
  document.querySelector('[data-act="nouveau"]').click();
  const q = document.querySelector('.ov [data-f="qte"]');
  assert.equal(q.min, '1');
  assert.ok(q.hasAttribute('data-entier'));
  const touche = new dom.window.KeyboardEvent('keydown', { key: '-', bubbles: true, cancelable: true });
  q.dispatchEvent(touche);
  assert.equal(touche.defaultPrevented, true);
  saisir(q, '-5');
  assert.equal(q.value, '5');
  fermerTout();
});

test('ordonnance : « Façon de prendre » remplace « Durée »', () => {
  document.body.innerHTML = renderOrdonnancesPage({ name: 'T', login: 'med', role: 'Médecin', medecinId: 1 });
  document.querySelector('[data-act="nouveau"]').click();
  const texte = document.querySelector('.ov').textContent;
  assert.ok(texte.includes('Façon de prendre'));
  assert.ok(!/Durée/.test(texte));
  assert.equal(document.querySelector('.ov [data-f="duree"]').maxLength, 60);
  fermerTout();
});

test('consultation : plus de champ date, la date est celle du rendez-vous', () => {
  const base = S.D.rdv.find((x) => x.statut === 'Confirmé');
  const r = { id: 9301, date: jour(-3), heure: '08:00', motif: 'x', statut: 'Confirmé', pat: base.pat, med: base.med };
  S.D.rdv.push(r);
  document.body.innerHTML = renderConsultationsPage({ name: 'T', login: 'med', role: 'Médecin', medecinId: base.med });
  document.querySelector('[data-act="nouveau"]').click();
  assert.equal(document.querySelector('.ov [data-f="date"]'), null);
  document.querySelector('.ov [data-f="rdv"]').value = '9301';
  for (const k of ['motif', 'obs', 'diag']) document.querySelector(`.ov [data-f="${k}"]`).value = 'x';
  document.querySelector('.ov [data-act="enregistrer"]').click();
  assert.equal(S.D.consult.at(-1).date, jour(-3));
  fermerTout();
});

test('rendez-vous : la date se tape aussi en jj/mm/aaaa, une date passée reste refusée', () => {
  document.body.innerHTML = renderRendezVousPage({ name: 'T', login: 'accueil', role: 'Réception' });
  document.querySelector('[data-act="nouveau"]').click();
  const champ = document.querySelector('.ov [data-f="date"]');
  assert.equal(champ.type, 'text');
  assert.equal(champ.placeholder, 'jj/mm/aaaa');
  document.querySelector('.ov [data-f="heure"]').value = '10:00';
  document.querySelector('.ov [data-f="motif"]').value = 'Suivi';
  const avant = S.D.rdv.length;
  champ.value = '01/01/2020'; // dans le passé
  document.querySelector('.ov [data-act="enregistrer"]').click();
  assert.equal(S.D.rdv.length, avant);
  fermerTout();
  document.querySelector('[data-act="nouveau"]').click();
  document.querySelector('.ov [data-f="heure"]').value = '10:00';
  document.querySelector('.ov [data-f="motif"]').value = 'Suivi';
  saisir(document.querySelector('.ov [data-f="date"]'), '15032099');
  assert.equal(document.querySelector('.ov [data-f="date"]').value, '15/03/2099');
  document.querySelector('.ov [data-act="enregistrer"]').click();
  assert.equal(S.D.rdv.length, avant + 1);
  assert.equal(S.D.rdv.at(-1).date, '2099-03-15');
  fermerTout();
});
