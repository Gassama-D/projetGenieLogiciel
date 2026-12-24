import test from 'node:test';
import assert from 'node:assert/strict';
process.env.AUTH_SECRET = process.env.AUTH_SECRET || 'test-secret-only-for-unit-tests';
const { createToken, hashPassword, verifyPassword, verifyToken } = await import('../../backend/src/services/auth.service.js');

test('chiffre un mot de passe sans conserver sa valeur', async () => {
  const hash = await hashPassword('MotDePasseSolide!');
  assert.match(hash, /^scrypt\$16384\$8\$1\$/);
  assert.equal(await verifyPassword('MotDePasseSolide!', hash), true);
  assert.equal(await verifyPassword('MauvaisMotDePasse', hash), false);
});

test('crée et vérifie une session signée', () => {
  const token = createToken({ id: 12, role: 'Médecin', medecinId: 4, patientId: null });
  const session = verifyToken(token);
  assert.equal(session.sub, 12);
  assert.equal(session.role, 'Médecin');
  assert.equal(session.medecinId, 4);
  assert.equal(verifyToken(`${token}x`), null);
});
