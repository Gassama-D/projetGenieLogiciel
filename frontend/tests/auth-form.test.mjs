import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { renderLogin } from '../src/modules/auth/auth.js';
import { apiRequest } from '../src/services/api.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('public registration is limited to Patient and collects a linked patient profile', () => {
  const html = renderLogin();
  assert.match(html, /name="role" value="Patient"/);
  assert.match(html, /name="patient_nom"/);
  assert.match(html, /name="patient_prenom"/);
  assert.match(html, /name="patient_sexe"/);
  assert.doesNotMatch(html, /<option>Médecin<\/option>|<option>Personnel d’accueil<\/option>/);
});

test('landing carousel references three bundled clinician photos', async () => {
  const html = renderLogin();
  const photos = [...html.matchAll(/src="\.\.\/src\/assets\/(home-doctor-[^"]+\.jpg)"/g)].map((m) => m[1]);
  assert.equal(photos.length, 3);
  assert.equal(new Set(photos).size, 3);
  for (const photo of photos) await access(resolve(root, 'src/assets', photo));
});


test('login API reports network and non-JSON server errors clearly', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
    await assert.rejects(apiRequest('/auth/login'), /serveur est momentanément injoignable/);

    globalThis.fetch = async () => ({ ok: false, status: 502, json: async () => { throw new Error('not JSON'); } });
    await assert.rejects(apiRequest('/auth/login'), /erreur HTTP 502/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
