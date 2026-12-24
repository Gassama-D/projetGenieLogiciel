# Tests

Les tests couvriront la connexion, les droits, les patients, consultations, rendez-vous, stocks, factures, paiements, sauvegarde/restauration et affichage mobile.

## Contenu actuel

- `plan-de-tests.md` : tests manuels (accès, pharmacie, stocks, matériel, responsive) et liste des bugs trouvés.
- `unit/` : tests automatiques des règles de stock et de matériel.
- `e2e/` : parcours automatique dans un navigateur, sur ordinateur, tablette et téléphone (connexion simulée).

## Lancer les tests

Depuis la racine du projet (Node.js 22 ou plus récent) :

```bash
node --test "tests/unit/*.test.mjs"
```

Pour le parcours navigateur, installer Playwright une seule fois, puis lancer :

```bash
npm install --no-save playwright
npx playwright install chromium
node tests/e2e/pharmacie.e2e.mjs
node tests/e2e/pharmacie-api.e2e.mjs
```
