import test from 'node:test';
import assert from 'node:assert/strict';
import { canAccessPage, renderNavigation } from '../../frontend/src/utils/navigation.js';

const links = (role) => renderNavigation('dashboard', role);

test('le menu médecin ne montre que ses modules autorisés', () => {
  const menu = links('Médecin');
  for (const page of ['dashboard', 'patients', 'rendez-vous', 'consultations', 'ordonnances']) assert.match(menu, new RegExp(`#${page}(?:["'])`));
  for (const page of ['utilisateurs', 'journal', 'personnel', 'materiel', 'facturation', 'paiements', 'sauvegardes', 'stocks']) assert.doesNotMatch(menu, new RegExp(`#${page}(?:["'])`));
});

test('la réception ne voit que les patients et les rendez-vous', () => {
  const menu = links('Personnel d’accueil');
  assert.match(menu, /href="#patients">Patients<\/a>/);
  assert.match(menu, /#rendez-vous/);
  assert.doesNotMatch(menu, />Accueil<\/a>/);
  assert.doesNotMatch(menu, /#dashboard|#utilisateurs|#journal|#personnel|#facturation/);
});

test('le DG voit ses pages de surveillance, sans accès aux écrans d’administration des comptes', () => {
  const menu = links('Directeur général');
  for (const page of ['dashboard', 'journal', 'personnel', 'materiel', 'pharmacie', 'stocks', 'facturation', 'paiements', 'sauvegardes']) assert.match(menu, new RegExp(`#${page}(?:["'])`));
  for (const page of ['utilisateurs', 'patients', 'rendez-vous', 'consultations', 'ordonnances']) assert.doesNotMatch(menu, new RegExp(`#${page}(?:["'])`));
});

test('les alias reçus dans une ancienne session sont normalisés avant le contrôle des pages', () => {
  assert.equal(canAccessPage('patients', 'medecin'), true);
  assert.equal(canAccessPage('patients', 'admin'), false);
  assert.equal(canAccessPage('utilisateurs', 'admin'), true);
});
