import test from 'node:test';
import assert from 'node:assert/strict';
import { originAutorisee } from '../../backend/src/app.js';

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
