// Après une erreur du serveur, le bouton redevient utilisable (il ne reste pas sur « Enregistrement… »)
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

const reponse = (status, corps) => ({ ok: status < 400, status, json: async () => corps });
globalThis.fetch = async (url, opts = {}) => {
  const cle = `${opts.method || 'GET'} ${new URL(url).pathname.replace(/^\/api/, '')}`;
  if (cle === 'GET /patients') return reponse(200, { patients: [{ id: 1, identifiant: 'PAT-0001', nom: 'Diallo', prenom: 'Mariama', date_naissance: '1994-03-12', sexe: 'F' }], pagination: {} });
  if (cle === 'GET /rendez-vous') return reponse(200, { rendezVous: [{ id: 7, patient_id: 1, medecin_id: 5, date_rendez_vous: '2099-01-10', heure: '09:00:00', statut: 'confirme', motif: 'Suivi' }], pagination: {} });
  if (cle === 'GET /medecins') return reponse(200, { medecins: [{ id: 5, matricule: 'MED-005', nom_complet: 'Mohamed Condé', specialite: 'Généraliste', services: [] }] });
  if (cle === 'POST /rendez-vous') return reponse(422, { message: 'Ce médecin est occupé à cette heure.' });
  if (cle === 'PATCH /rendez-vous/7/annuler') return reponse(422, { message: 'Annulation impossible.' });
  if (cle === 'POST /patients') return reponse(400, { message: 'Validation', details: ['Le champ « nom » est obligatoire.'] });
  return reponse(404, { message: 'Introuvable' });
};
const attendre = (ms = 80) => new Promise((r) => setTimeout(r, ms));
const { renderRendezVousPage } = await import('../src/modules/rendez-vous/rendez-vous.js');
const { renderPatientsPage } = await import('../src/modules/patients/patients.js');
const reception = { name: 'T', login: 'accueil', role: 'Réception' };
const fermerTout = () => document.querySelectorAll('.ov').forEach((e) => e.remove());

test('rendez-vous : médecin occupé, le bouton Enregistrer redevient utilisable', async () => {
  document.body.innerHTML = renderRendezVousPage(reception);
  await attendre(150);
  document.querySelector('[data-act="nouveau"]').click();
  document.querySelector('.ov [data-f="date"]').value = '15/03/2099';
  document.querySelector('.ov [data-f="heure"]').value = '09:31';
  document.querySelector('.ov [data-f="motif"]').value = 'Suivi';
  document.querySelector('.ov [data-act="enregistrer"]').click();
  await attendre(150);
  const formulaire = document.querySelector('.ov [data-act="enregistrer"]');
  assert.ok(formulaire, 'le formulaire est toujours ouvert');
  assert.equal(formulaire.disabled, false);
  assert.equal(formulaire.textContent, 'Enregistrer');
  assert.match([...document.querySelectorAll('.ov')].at(-1).textContent, /médecin est occupé/);
  fermerTout();
});

test('rendez-vous : annulation refusée, le bouton Confirmer redevient utilisable', async () => {
  document.body.innerHTML = renderRendezVousPage(reception);
  await attendre(150);
  document.querySelector('[data-act="annuler"]').click();
  document.querySelector('.ov [data-f="mot"]').value = 'Absent';
  document.querySelector('.ov [data-act="confirmer-annulation"]').click();
  await attendre(150);
  const bouton = document.querySelector('.ov [data-act="confirmer-annulation"]');
  assert.equal(bouton.disabled, false);
  assert.equal(bouton.textContent, 'Confirmer');
  fermerTout();
});

test('patients : erreur du serveur, le bouton Enregistrer redevient utilisable', async () => {
  document.body.innerHTML = renderPatientsPage(reception);
  await attendre(150);
  document.querySelector('[data-act="nouveau"]').click();
  for (const k of ['nom', 'prenom', 'tel', 'adr']) document.querySelector(`.ov [data-f="${k}"]`).value = 'X';
  document.querySelector('.ov [data-f="dn"]').value = '01/01/2000';
  document.querySelector('.ov [data-act="enregistrer"]').click();
  await attendre(150);
  const bouton = document.querySelector('.ov [data-act="enregistrer"]');
  assert.equal(bouton.disabled, false);
  assert.equal(bouton.textContent, 'Enregistrer');
  fermerTout();
});
