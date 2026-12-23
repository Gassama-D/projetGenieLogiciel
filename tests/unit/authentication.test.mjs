import test from 'node:test';
import assert from 'node:assert/strict';
import { attachDevelopmentIdentity } from '../../backend/src/middlewares/authentication.js';

function identity(headers = {}) {
  const request = { headers };
  let nextCalled = false;
  attachDevelopmentIdentity(request, {}, () => { nextCalled = true; });
  return { request, nextCalled };
}

test('construit une identité normalisée avec les identifiants valides', () => {
  const result = identity({
    'x-user-role': 'finance',
    'x-user-id': '12',
    'x-medecin-id': '4',
    'x-patient-id': '7',
  });

  assert.equal(result.nextCalled, true);
  assert.deepEqual(result.request.user, {
    role: 'Personnel financier',
    id: 12,
    medecinId: 4,
    patientId: 7,
  });
});

test('ignore les identifiants absents, nuls ou invalides', () => {
  const result = identity({
    'x-user-role': 'medecin',
    'x-user-id': '-1',
    'x-medecin-id': 'abc',
    'x-patient-id': '0',
  });

  assert.deepEqual(result.request.user, {
    role: 'Médecin',
    id: null,
    medecinId: null,
    patientId: null,
  });
});

test('laisse une requête anonyme sans identité', () => {
  const result = identity();
  assert.equal(result.nextCalled, true);
  assert.equal(result.request.user, undefined);
});
