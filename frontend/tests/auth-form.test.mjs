import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { renderLogin } from '../src/modules/auth/auth.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('registration includes the Patient role', () => {
  assert.match(renderLogin(), /<option>Patient<\/option>/);
});

test('landing carousel references three bundled clinician photos', async () => {
  const html = renderLogin();
  const photos = [...html.matchAll(/src="\.\.\/src\/assets\/(pexels-doctor-[^"]+\.jpg)"/g)].map((m) => m[1]);
  assert.equal(photos.length, 3);
  for (const photo of photos) await access(resolve(root, 'src/assets', photo));
});
