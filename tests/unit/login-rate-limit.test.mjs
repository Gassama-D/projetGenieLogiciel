import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { limiterConnexions } from '../../backend/src/middlewares/login-rate-limit.js';

function tentative(limiter, login, ip, statusCode = 401) {
  const response = new EventEmitter();
  response.statusCode = 200;
  response.set = (name, value) => { response.headers ??= {}; response.headers[name] = value; return response; };
  response.status = (status) => { response.statusCode = status; return response; };
  response.json = (body) => { response.body = body; return response; };
  let autorisee = false;
  limiter({ body: { login }, ip }, response, () => { autorisee = true; });
  if (autorisee) {
    response.statusCode = statusCode;
    response.emit('finish');
  }
  return { autorisee, response };
}

test('bloque après cinq échecs pour un identifiant, même depuis plusieurs IP', () => {
  const limiter = limiterConnexions();
  for (let index = 0; index < 5; index += 1) {
    assert.equal(tentative(limiter, 'compte.test', `192.0.2.${index + 1}`).autorisee, true);
  }
  const resultat = tentative(limiter, 'compte.test', '198.51.100.8');
  assert.equal(resultat.autorisee, false);
  assert.equal(resultat.response.statusCode, 429);
  assert.ok(Number(resultat.response.headers['Retry-After']) > 0);
});

test('bloque après cinq échecs pour une IP, même sur plusieurs identifiants', () => {
  const limiter = limiterConnexions();
  for (let index = 0; index < 5; index += 1) {
    assert.equal(tentative(limiter, `compte.${index}`, '192.0.2.10').autorisee, true);
  }
  const resultat = tentative(limiter, 'autre.compte', '192.0.2.10');
  assert.equal(resultat.autorisee, false);
  assert.equal(resultat.response.statusCode, 429);
  assert.equal(resultat.response.body.message, 'Trop de tentatives. Réessayez dans quelques minutes.');
});

test('une connexion réussie remet à zéro les compteurs du compte et de l’IP', () => {
  const limiter = limiterConnexions();
  for (let index = 0; index < 4; index += 1) tentative(limiter, 'compte.test', '192.0.2.10');
  assert.equal(tentative(limiter, 'compte.test', '192.0.2.10', 200).autorisee, true);
  for (let index = 0; index < 4; index += 1) {
    assert.equal(tentative(limiter, `compte.${index}`, '192.0.2.10').autorisee, true);
  }
});
