// Les petits boutons des tableaux (Annuler, Modifier...) ne passent pas à la ligne ; le texte se réduit si la place manque
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/modules/medical-commun/styles.js', import.meta.url), 'utf8');

test('styles : les petits boutons restent sur une seule ligne', () => {
  assert.match(css, /\.med \.btn\.sm\{white-space:nowrap\}/);
});
test('styles : le texte des boutons de la colonne Actions se réduit avec la largeur (jamais sous 11 px)', () => {
  assert.match(css, /\.med td\[data-noclick\] \.btn\.sm\{font-size:clamp\(11px,1\.05vw,13px\)/);
});
