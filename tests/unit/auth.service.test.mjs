import test from 'node:test';
import assert from 'node:assert/strict';
process.env.AUTH_SECRET = process.env.AUTH_SECRET || 'test-secret-only-for-unit-tests';
const { creerUtilisateurParAdministrateur, createToken, hashPassword, inscrire, verifyPassword, verifyToken } = await import('../../backend/src/services/auth.service.js');
const { db } = await import('../../backend/src/config/database.js');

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

test('inscription publique : crée uniquement un compte Patient lié à sa fiche', async () => {
  const original = db.getConnection;
  const statements = [];
  let committed = false;
  db.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => { committed = true; },
    rollback: async () => {},
    release: () => {},
    query: async (sql, params) => {
      statements.push({ sql, params });
      if (sql.startsWith('SELECT id FROM roles')) return [[{ id: 7 }]];
      if (sql.startsWith('INSERT INTO utilisateurs')) return [{ insertId: 44 }];
      if (sql.startsWith('INSERT INTO patients')) return [{ insertId: 91 }];
      return [{ affectedRows: 1 }];
    },
  });
  try {
    const result = await inscrire({
      name: 'Patient Test', login: 'patient.nouveau', password: 'motdepasse-solide', role: 'Patient',
      patient: { nom: 'Diallo', prenom: 'Awa', date_naissance: '1998-04-12', sexe: 'F' },
    });
    assert.equal(result.status, 'pending');
    assert.equal(committed, true);
    assert.ok(statements.some(({ sql }) => sql.includes('INSERT INTO dossiers_medicaux')));
    assert.ok(statements.some(({ sql, params }) => sql.startsWith('UPDATE patients') && params[0] === 'PAT-0091'));
    assert.equal(statements.some(({ sql }) => sql.includes('INSERT INTO personnel')), false);
  } finally {
    db.getConnection = original;
  }
});

test('inscription publique refuse un rôle administratif avant toute écriture', async () => {
  await assert.rejects(
    inscrire({ name: 'Compte admin', login: 'admin.created', password: 'motdepasse-solide', role: 'Administrateur' }),
    (error) => error.status === 422 && /attribué par un administrateur/.test(error.message),
  );
});

test('création admin d’un médecin crée sa fiche liée dans la transaction', async () => {
  const original = db.getConnection;
  const statements = [];
  db.getConnection = async () => ({
    beginTransaction: async () => {}, commit: async () => {}, rollback: async () => {}, release: () => {},
    query: async (sql, params) => {
      statements.push({ sql, params });
      if (sql.startsWith('SELECT id FROM roles')) return [[{ id: 3 }]];
      if (sql.startsWith('INSERT INTO utilisateurs')) return [{ insertId: 45 }];
      return [{ affectedRows: 1 }];
    },
  });
  try {
    const result = await creerUtilisateurParAdministrateur({
      name: 'Dr Awa Diallo', login: 'dr.awa', password: 'motdepasse-solide', role: 'Médecin',
    });
    assert.equal(result.role, 'Médecin');
    assert.ok(statements.some(({ sql, params }) => sql.startsWith('INSERT INTO personnel') && params[0] === 45));
  } finally {
    db.getConnection = original;
  }
});
