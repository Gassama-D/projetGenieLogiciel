// Affichage (Ahmadou Bah) : heure en 24 h, aperçu d'ordonnance sans débordement, lignes séparées, couleur du bandeau
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.sessionStorage = dom.window.sessionStorage;

const U = await import('../src/modules/medical-commun/ui.js');
const S = await import('../src/services/donnees-demo.js');
const { renderRendezVousPage } = await import('../src/modules/rendez-vous/rendez-vous.js');

const css = readFileSync(new URL('../src/modules/medical-commun/styles.js', import.meta.url), 'utf8');
const choisir = (el, v) => { el.value = v; el.dispatchEvent(new dom.window.Event('change', { bubbles: true })); };

test('heure : « 20 h 00 » à l’écran, « 20:00 » gardé pour le programme', () => {
  assert.equal(U.hFr('20:00'), '20 h 00');
  assert.equal(U.hFr('08:05:00'), '08 h 05');
  assert.equal(U.hFr(''), '');
});

test('rendez-vous : l’heure se choisit en 24 h avec deux listes (heures, minutes), sans AM/PM', () => {
  document.body.innerHTML = renderRendezVousPage({ name: 'T', login: 'accueil', role: 'Réception' });
  document.querySelector('[data-act="nouveau"]').click();
  const h = document.querySelector('.ov [data-hm="h"]');
  const m = document.querySelector('.ov [data-hm="m"]');
  assert.equal(h.options.length, 25); // « -- » + 00…23
  assert.equal(m.options.length, 61);
  assert.ok([...h.options].some((o) => o.value === '20'));
  assert.ok(!document.querySelector('.ov input[type="time"]'));
  choisir(h, '20');
  assert.equal(m.value, '00'); // minutes à 00 si on ne les choisit pas
  assert.equal(document.querySelector('.ov [data-f="heure"]').value, '20:00');
  choisir(m, '45');
  assert.equal(document.querySelector('.ov [data-f="heure"]').value, '20:45');
  document.querySelectorAll('.ov').forEach((e) => e.remove());
});

test('rendez-vous : un rendez-vous créé à 20:45 s’affiche « 20 h 45 » dans la liste', () => {
  document.body.innerHTML = renderRendezVousPage({ name: 'T', login: 'accueil', role: 'Réception' });
  document.querySelector('[data-act="nouveau"]').click();
  choisir(document.querySelector('.ov [data-hm="h"]'), '20');
  choisir(document.querySelector('.ov [data-hm="m"]'), '45');
  const d = new Date(); d.setDate(d.getDate() + 60);
  document.querySelector('.ov [data-f="date"]').value = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  document.querySelector('.ov [data-f="motif"]').value = 'Test heure';
  document.querySelector('.ov [data-act="enregistrer"]').click();
  assert.equal(S.D.rdv.at(-1).heure, '20:45');
  assert.match(document.body.textContent, /20 h 45/);
});

test('rendez-vous : sans heure choisie, l’enregistrement est refusé', () => {
  document.body.innerHTML = renderRendezVousPage({ name: 'T', login: 'accueil', role: 'Réception' });
  const avant = S.D.rdv.length;
  document.querySelector('[data-act="nouveau"]').click();
  document.querySelector('.ov [data-f="motif"]').value = 'Sans heure';
  document.querySelector('.ov [data-act="enregistrer"]').click();
  assert.equal(S.D.rdv.length, avant);
  assert.equal(document.querySelector('.ov [data-hm="h"]').style.borderColor, 'var(--ba)');
  document.querySelectorAll('.ov').forEach((e) => e.remove());
});

test('styles : l’aperçu d’ordonnance ne déborde pas, les lignes sont séparées en noir, plus d’orange', () => {
  assert.match(css, /\.med \.paper table\{min-width:0;table-layout:fixed\}/);
  assert.match(css, /\.med td\{[^}]*border-top:1px solid var\(--sep\)/);
  assert.match(css, /\.med \.rt tr\{[^}]*border-top:1px solid var\(--sep\)/); // téléphone
  assert.match(css, /--sep:#111/);
  assert.ok(!/#fff1d6|#a86500|#f0b24a/i.test(css), 'plus de couleur orange');
});
