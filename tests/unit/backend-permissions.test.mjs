import test from 'node:test';
import assert from 'node:assert/strict';
import { normaliserRole, requirePermission } from '../../backend/src/middlewares/permissions.js';

function execute(role, permission) {
  const response = { statusCode: null, body: null, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; } };
  let nextCalled = false;
  requirePermission(permission)({ user: role ? { role } : undefined, headers: { 'x-user-role': role } }, response, () => { nextCalled = true; });
  return { response, nextCalled };
}

test('normalise les anciens alias de rôle', () => {
  assert.equal(normaliserRole('reception'), 'Personnel d’accueil');
  assert.equal(normaliserRole('pharmacie'), 'Responsable de pharmacie');
  assert.equal(normaliserRole('finance'), 'Personnel financier');
});

test('refuse une route médicale sans rôle', () => {
  const { response, nextCalled } = execute('', 'patients.read');
  assert.equal(nextCalled, false);
  assert.equal(response.statusCode, 401);
  assert.deepEqual(response.body, { message: 'Authentification requise.' });
});

test('ignore un rôle forgé dans x-user-role sans session', () => {
  const response = { statusCode: null, body: null, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; } };
  let nextCalled = false;
  requirePermission('patients.read')({ headers: { 'x-user-role': 'medecin' } }, response, () => { nextCalled = true; });
  assert.equal(nextCalled, false);
  assert.equal(response.statusCode, 401);
});

test('autorise le médecin à lire les patients', () => {
  const { response, nextCalled } = execute('medecin', 'patients.read');
  assert.equal(nextCalled, true);
  assert.equal(response.statusCode, null);
});

test('refuse la consultation médicale au personnel d’accueil', () => {
  const { response, nextCalled } = execute('reception', 'consultations.read');
  assert.equal(nextCalled, false);
  assert.equal(response.statusCode, 403);
});

test('la direction consulte la finance sans pouvoir la modifier', () => {
  assert.equal(execute('dg', 'finance.invoice.read').nextCalled, true);
  assert.equal(execute('dg', 'finance.invoice.create').nextCalled, false);
});

test('la direction consulte le matériel et les stocks sans droit d’écriture', () => {
  assert.equal(execute('dg', 'materiel.read').nextCalled, true);
  assert.equal(execute('dg', 'materiel.create').nextCalled, false);
  assert.equal(execute('dg', 'stock.read').nextCalled, true);
  assert.equal(execute('dg', 'stock.write').nextCalled, false);
});

test('l’administrateur gère le matériel et les écritures financières sans suppression', () => {
  assert.equal(execute('admin', 'materiel.create').nextCalled, true);
  assert.equal(execute('admin', 'finance.invoice.create').nextCalled, true);
  assert.equal(execute('admin', 'finance.payment.create').nextCalled, true);
  assert.equal(execute('admin', 'finance.invoice.delete').nextCalled, false);
});

test('la fiche du personnel reste lisible par l’administrateur et le DG, modifiable par l’administrateur', () => {
  assert.equal(execute('admin', 'personnel.read').nextCalled, true);
  assert.equal(execute('dg', 'personnel.read').nextCalled, true);
  assert.equal(execute('admin', 'personnel.create').nextCalled, true);
  assert.equal(execute('admin', 'personnel.update').nextCalled, true);
  assert.equal(execute('dg', 'personnel.create').nextCalled, false);
  assert.equal(execute('medecin', 'personnel.read').nextCalled, false);
});

test('seul le responsable de pharmacie gère le catalogue des produits', () => {
  assert.equal(execute('pharmacie', 'produits.write').nextCalled, true);
  assert.equal(execute('admin', 'produits.write').nextCalled, false);
  assert.equal(execute('medecin', 'produits.write').nextCalled, false);
  assert.equal(execute('dg', 'produits.write').nextCalled, false);
});
