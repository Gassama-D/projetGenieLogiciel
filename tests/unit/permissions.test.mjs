import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPermission } from '../../frontend/src/utils/permissions.js';

test('l’administrateur possède les permissions financières complètes', () => {
  assert.equal(hasPermission('Administrateur', 'finance.invoice.delete'), true);
  assert.equal(hasPermission('Administrateur', 'system.backup.restore'), true);
});

test('le responsable financier conserve uniquement les permissions nécessaires', () => {
  assert.equal(hasPermission('Finance', 'finance.invoice.create'), true);
  assert.equal(hasPermission('Finance', 'finance.export'), true);
  assert.equal(hasPermission('Finance', 'finance.invoice.delete'), false);
  assert.equal(hasPermission('Finance', 'system.backup.restore'), false);
});
