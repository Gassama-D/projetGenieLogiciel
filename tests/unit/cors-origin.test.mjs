import test from 'node:test';
import assert from 'node:assert/strict';
import { app, originAutorisee } from '../../backend/src/app.js';

test('autorise les requêtes de la même origine Render', () => {
  assert.equal(originAutorisee('https://clinique-toure-recette.onrender.com'), true);
});

test('continue de refuser les origines inconnues en production', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    assert.equal(originAutorisee('https://site-inconnu.example'), false);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});

test('autorise les requêtes sans en-tête Origin', () => {
  assert.equal(originAutorisee(undefined), true);
});

test('répond 403 avec un message JSON aux origines CORS refusées', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  await new Promise((resolve) => server.once('listening', resolve));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://site-inconnu.example',
      'Access-Control-Request-Method': 'POST',
    },
  });

  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { message: 'Origine non autorisée.' });
});
