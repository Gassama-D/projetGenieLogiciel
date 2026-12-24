// Tests unitaires des règles du matériel. Lancer depuis la racine du projet : node --test "tests/unit/*.test.mjs"
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { changeEtat, countByEtat, maintenanceStatus, validateMateriel } from '../../frontend/src/modules/materiel/materiel-logic.js';
import { addMateriel, getMateriel, getMaterielEvents, getMaterielJournal, resetMateriel, setEtat } from '../../frontend/src/modules/materiel/materiel-data.js';

const TODAY = '2026-12-19';
const items = [
  { id: 1, nom: 'A', etat: 'Fonctionnel', prochaineMaintenance: '2027-06-01' },
  { id: 2, nom: 'B', etat: 'En maintenance', prochaineMaintenance: '2026-12-25' },
  { id: 3, nom: 'C', etat: 'Hors service', prochaineMaintenance: '2026-12-01' },
];

test('maintenance : à jour, bientôt, en retard, non planifiée', () => {
  assert.equal(maintenanceStatus(items[0], TODAY).code, 'ok');
  assert.equal(maintenanceStatus(items[1], TODAY).code, 'proche');
  assert.equal(maintenanceStatus(items[2], TODAY).code, 'retard');
  assert.equal(maintenanceStatus({ etat: 'Fonctionnel' }, TODAY).code, 'na');
  assert.equal(maintenanceStatus({ prochaineMaintenance: '2026-12-19' }, TODAY).code, 'proche', 'aujourd’hui n’est pas en retard');
});

test('comptage par état', () => {
  assert.deepEqual(countByEtat(items), { Fonctionnel: 1, 'En maintenance': 1, 'Hors service': 1 });
});

test('ajout : champs obligatoires et dates', () => {
  const ok = { nom: 'Scanner', categorie: 'Diagnostic', localisation: 'Salle 3', prochaineMaintenance: '2027-03-01' };
  assert.equal(validateMateriel(ok, TODAY).ok, true);
  assert.equal(validateMateriel({ ...ok, nom: ' ' }, TODAY).ok, false);
  assert.equal(validateMateriel({ ...ok, categorie: '' }, TODAY).ok, false);
  assert.equal(validateMateriel({ ...ok, categorie: 'Inconnue' }, TODAY).ok, false);
  assert.equal(validateMateriel({ ...ok, localisation: '' }, TODAY).ok, false);
  assert.equal(validateMateriel({ ...ok, prochaineMaintenance: '' }, TODAY).ok, false);
  assert.equal(validateMateriel({ ...ok, prochaineMaintenance: '2026-12-18' }, TODAY).ok, false);
});

test('changement d’état : valide, identique, inconnu, introuvable', () => {
  const done = changeEtat(items, 1, 'En maintenance');
  assert.equal(done.ok, true);
  assert.equal(done.items.find((i) => i.id === 1).etat, 'En maintenance');
  assert.equal(items[0].etat, 'Fonctionnel', 'la liste d’origine ne change pas');
  assert.equal(changeEtat(items, 1, 'Fonctionnel').ok, false);
  assert.equal(changeEtat(items, 1, 'Cassé').ok, false);
  assert.equal(changeEtat(items, 99, 'Fonctionnel').ok, false);
});

test('magasin : ajout et changement d’état sont journalisés', () => {
  resetMateriel(TODAY);
  const count = getMateriel().length;
  const added = addMateriel({ nom: 'Scanner', categorie: 'Diagnostic', localisation: 'Salle 3', prochaineMaintenance: '2027-03-01' }, 'Test', TODAY, new Date('2026-12-19T09:30:00Z'));
  assert.equal(added.ok, true);
  assert.equal(getMateriel().length, count + 1);
  assert.equal(getMateriel().at(-1).etat, 'Fonctionnel');

  assert.equal(setEtat(added.item.id, 'Hors service', 'Test').ok, true);
  assert.equal(getMateriel().at(-1).etat, 'Hors service');
  assert.equal(getMaterielEvents().length, 2);
  assert.equal(getMaterielJournal()[1].time, '2026-12-19 09:30');

  assert.equal(addMateriel({ nom: '' }, 'Test', TODAY).ok, false);
  assert.equal(getMaterielEvents().length, 2, 'un refus n’est pas journalisé');
});

test('ajout : nom trop long, catégorie inconnue et date impossible refusés', () => {
  const ok = { nom: 'Scanner', categorie: 'Diagnostic', localisation: 'Salle 3', prochaineMaintenance: '2027-01-01' };
  assert.equal(validateMateriel(ok, TODAY).ok, true);
  assert.equal(validateMateriel({ ...ok, nom: 'N'.repeat(101) }, TODAY).ok, false);
  assert.equal(validateMateriel({ ...ok, nom: 'N'.repeat(100) }, TODAY).ok, true);
  assert.equal(validateMateriel({ ...ok, nom: ' a ' }, TODAY).ok, false, 'nom trop court');
  assert.equal(validateMateriel({ ...ok, categorie: 'Inconnue' }, TODAY).ok, false);
  assert.equal(validateMateriel({ ...ok, localisation: '   ' }, TODAY).ok, false);
  assert.equal(validateMateriel({ ...ok, prochaineMaintenance: '2027-02-30' }, TODAY).ok, false);
  assert.equal(validateMateriel({ ...ok, prochaineMaintenance: TODAY }, TODAY).ok, true, 'maintenance aujourd’hui acceptée');
});
