import test from 'node:test';
import assert from 'node:assert/strict';
import { welcomeGreeting } from '../../frontend/src/utils/greeting.js';

test('le médecin est accueilli par son titre et son nom complet', () => {
  assert.equal(welcomeGreeting({ role: 'Médecin', name: 'Aliou Diallo' }), 'Bonjour et bienvenue, Dr Aliou Diallo');
  assert.equal(welcomeGreeting({ role: 'Médecin', name: 'Dr Aliou Diallo' }), 'Bonjour et bienvenue, Dr Aliou Diallo');
});

test('les autres espaces affichent un accueil adapté à leur rôle', () => {
  assert.equal(welcomeGreeting({ role: 'Administrateur', name: 'Salim Diaby' }), 'Bonjour et bienvenue, Administrateur — Salim Diaby');
  assert.equal(welcomeGreeting({ role: 'Directeur général', name: 'Moussa Bah' }), 'Bonjour et bienvenue, Directeur général — Moussa Bah');
  assert.equal(welcomeGreeting({ role: 'Personnel financier', name: 'Fanta Sylla' }), 'Bonjour et bienvenue, Personnel financier — Fanta Sylla');
  assert.equal(welcomeGreeting({ role: 'Administrateur', name: 'Administrateur test' }), 'Bonjour et bienvenue, Administrateur test');
});
