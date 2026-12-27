import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPermission } from '../../frontend/src/utils/permissions.js';

test('le directeur général consulte la finance sans la modifier', () => {
  assert.equal(hasPermission('Directeur général', 'finance.invoice.read'), true);
  assert.equal(hasPermission('Directeur général', 'finance.invoice.create'), false);
});

test('l’administrateur a une vision globale de la finance sans suppression', () => {
  assert.equal(hasPermission('Administrateur', 'finance.invoice.read'), true);
  assert.equal(hasPermission('Administrateur', 'finance.invoice.create'), true);
  assert.equal(hasPermission('Administrateur', 'finance.payment.create'), true);
  assert.equal(hasPermission('Administrateur', 'finance.invoice.delete'), false);
  assert.equal(hasPermission('Administrateur', 'system.backup.restore'), true);
});

test('le personnel financier conserve uniquement les permissions nécessaires', () => {
  assert.equal(hasPermission('Personnel financier', 'finance.invoice.create'), true);
  assert.equal(hasPermission('Personnel financier', 'finance.export'), true);
  assert.equal(hasPermission('Personnel financier', 'finance.invoice.delete'), false);
  assert.equal(hasPermission('Personnel financier', 'system.backup.restore'), false);
});
