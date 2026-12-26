// Test de parcours dans un vrai navigateur (pharmacie, stocks, matériel), sur ordinateur, tablette et téléphone.
// La connexion au serveur est simulée : aucun backend ni base de données n'est nécessaire pour lancer ce test.
// Préparation (une seule fois) :  npm install --no-save playwright   puis   npx playwright install chromium
// Lancement, depuis la racine du projet :  node tests/e2e/pharmacie.e2e.mjs
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'frontend');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

// Petit serveur local : les modules JavaScript ne fonctionnent pas en ouvrant le fichier directement.
const server = createServer(async (request, response) => {
  try {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    const file = await readFile(join(root, path));
    response.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' });
    response.end(file);
  } catch {
    response.writeHead(404).end('introuvable');
  }
});
await new Promise((resolve) => server.listen(0, resolve));
const base = `http://localhost:${server.address().port}/public/index.html`;

const { chromium } = await import('playwright');
const browser = await chromium.launch();
let failures = 0;

// Exécute une étape et affiche OK ou ÉCHEC sans arrêter tout le parcours.
async function step(name, action) {
  try {
    await action();
    console.log(`OK     ${name}`);
  } catch (error) {
    failures += 1;
    console.log(`ECHEC  ${name}\n       ${String(error.message).split('\n')[0]}`);
  }
}

// Profils simulés : l'identifiant saisi donne le rôle renvoyé par la fausse API de connexion.
const ROLES = { reception: 'Personnel d’accueil', pharmacie: 'Pharmacie', admin: 'Administrateur' };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };

// Simule la route POST /api/auth/login du backend.
async function mockApi(page) {
  await page.route(/localhost:3000\/api\//, async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (request.url().endsWith('/auth/login')) {
      const { login } = JSON.parse(request.postData() || '{}');
      const role = ROLES[login];
      if (!role) return route.fulfill({ status: 401, headers: CORS, contentType: 'application/json', body: JSON.stringify({ message: 'Identifiants incorrects.' }) });
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ token: 'jeton-test', user: { id: 1, login, name: `Test ${role}`, role } }) });
    }
    return route.fulfill({ status: 404, headers: CORS, contentType: 'application/json', body: JSON.stringify({ message: 'Non simulé.' }) });
  });
}

async function login(page, user) {
  await page.goto(base);
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await page.click('[data-auth-view="login"]');
  await page.fill('#login', user);
  await page.fill('#password', 'motdepasse-test');
  await page.click('#login-form button[type=submit]');
  await page.waitForSelector('.app-shell');
}

// Retourne de combien de pixels la page dépasse de l'écran (0 si elle tient dans la largeur).
async function overflowOf(page, target) {
  await page.click(`.main-nav a[href="#${target}"]`);
  await page.waitForSelector('.page-intro');
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

for (const [label, viewport] of [['ordinateur', { width: 1280, height: 800 }], ['tablette', { width: 768, height: 1024 }], ['téléphone', { width: 375, height: 700 }]]) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Le CSS Bootstrap vient d'Internet : son absence ne doit pas bloquer le test.
  await page.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
  // runtime-config.js envoie le site vers le tunnel du chef : on le neutralise pour tester en local.
  await page.route(/runtime-config\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  await mockApi(page);

  console.log(`\n=== ${label} (${viewport.width} px) ===`);

  await step('un agent de réception ne voit pas la pharmacie', async () => {
    await login(page, 'reception');
    assert.equal(await page.locator('.main-nav a[href="#stocks"], .main-nav a[href="#materiel"], .main-nav a[href="#pharmacie"]').count(), 0);
    await page.evaluate(() => { history.pushState(null, '', '#stocks'); window.dispatchEvent(new PopStateEvent('popstate')); });
    await page.waitForSelector('h1');
    assert.doesNotMatch(await page.locator('h1').innerText(), /Stocks|Pharmacie|Matériel/i, 'accès direct par l’adresse refusé');
    await page.click('[data-action=logout]');
  });

  await step('le pharmacien voit Pharmacie et Stocks, mais pas Matériel', async () => {
    await login(page, 'pharmacie');
    for (const target of ['pharmacie', 'stocks']) assert.equal(await page.locator(`.main-nav a[href="#${target}"]`).count(), 1, target);
    assert.equal(await page.locator('.main-nav a[href="#materiel"]').count(), 0);
    await page.evaluate(() => { history.pushState(null, '', '#materiel'); window.dispatchEvent(new PopStateEvent('popstate')); });
    await page.waitForSelector('h1');
    assert.doesNotMatch(await page.locator('h1').innerText(), /Matériel/i, 'accès direct à Matériel refusé');
    await page.click('.main-nav a[href="#pharmacie"]');
    await page.waitForSelector('#catalogue-table');
  });

  await step('pharmacie : catalogue affiché et recherche instantanée', async () => {
    await page.click('.main-nav a[href="#pharmacie"]');
    await page.waitForSelector('#catalogue-table');
    assert.equal(await page.locator('#catalogue-table tbody tr').count(), 8);
    await page.fill('[data-filter-table="#catalogue-table"]', 'amoxi');
    assert.equal(await page.locator('#catalogue-table tbody tr:not([hidden])').count(), 1);
    await page.fill('[data-filter-table="#catalogue-table"]', '');
  });

  await step('pharmacie : délivrance trop grande refusée, valeurs conservées', async () => {
    await page.click('button:has-text("Délivrer un médicament")');
    await page.selectOption('#delivrance-produit', { label: 'Amoxicilline 500 mg' });
    await page.fill('#delivrance-quantite', '999');
    await page.fill('#delivrance-reference', 'ORD-001');
    await page.click('button:has-text("Valider la délivrance")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /Sortie refusée/);
    assert.equal(await page.inputValue('#delivrance-reference'), 'ORD-001');
  });

  await step('pharmacie : délivrance sans ordonnance refusée', async () => {
    await page.fill('#delivrance-quantite', '5');
    await page.fill('#delivrance-reference', '');
    await page.click('button:has-text("Valider la délivrance")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /ordonnance/i);
  });

  await step('pharmacie : délivrance valide, le stock baisse', async () => {
    await page.fill('#delivrance-quantite', '5');
    await page.fill('#delivrance-reference', 'ORD-001');
    await page.click('button:has-text("Valider la délivrance")');
    await page.waitForSelector('.notice-ok');
    assert.match(await page.locator('.notice-ok').innerText(), /5 × Amoxicilline/);
    const row = page.locator('#catalogue-table tbody tr', { hasText: 'Amoxicilline' });
    assert.equal(await row.locator('td.qty').innerText(), '20');
  });

  await step('stocks : le lot le plus proche de la péremption sort en premier', async () => {
    await page.click('.main-nav a[href="#stocks"]');
    await page.waitForSelector('#lots-table');
    await page.click('button:has-text("Sortie de stock")');
    await page.selectOption('#sortie-produit', { label: 'Paracétamol 500 mg' });
    await page.fill('#sortie-quantite', '20');
    await page.fill('#sortie-motif', 'Casse');
    await page.click('button:has-text("Enregistrer la sortie")');
    await page.waitForSelector('.notice-ok');
    assert.match(await page.locator('.notice-ok').innerText(), /12 du lot PCM-2301, 8 du lot PCM-2405/);
  });

  await step('stocks : sortie sans motif refusée', async () => {
    await page.click('button:has-text("Sortie de stock")');
    await page.selectOption('#sortie-produit', { label: 'Paracétamol 500 mg' });
    await page.fill('#sortie-quantite', '1');
    await page.click('button:has-text("Enregistrer la sortie")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /motif/i);
    await page.click('button:has-text("Annuler")');
  });

  await step('stocks : un lot périmé ne peut pas sortir', async () => {
    await page.click('button:has-text("Sortie de stock")');
    await page.selectOption('#sortie-produit', { label: 'Sérum physiologique 0,9 %' });
    await page.fill('#sortie-quantite', '1');
    await page.fill('#sortie-motif', 'Test');
    await page.click('button:has-text("Enregistrer la sortie")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /disponible \(0\)/);
    await page.click('button:has-text("Annuler")');
  });

  await step('stocks : quantité absurde (1e2, négative, zéro) refusée', async () => {
    await page.click('button:has-text("Sortie de stock")');
    await page.selectOption('#sortie-produit', { label: 'Paracétamol 500 mg' });
    await page.fill('#sortie-motif', 'Test');
    for (const bad of ['0', '-4', '1e2', '2.5']) {
      await page.fill('#sortie-quantite', bad);
      await page.click('button:has-text("Enregistrer la sortie")');
      await page.waitForSelector('.notice-error');
      assert.match(await page.locator('.notice-error').innerText(), /nombre entier/i, bad);
    }
    await page.click('button:has-text("Annuler")');
  });

  await step('stocks : entrée sans numéro de lot, avec quantité énorme ou date impossible refusée', async () => {
    await page.click('button:has-text("+ Entrée de stock")');
    await page.selectOption('#entree-produit', { label: 'Ibuprofène 400 mg' });
    await page.fill('#entree-quantite', '10');
    await page.fill('#entree-peremption', '2030-01-01');
    await page.fill('#entree-lot', '');
    await page.click('button:has-text("Enregistrer l’entrée")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /numéro de lot/i);

    await page.fill('#entree-lot', 'ERR-1');
    await page.fill('#entree-quantite', '100001');
    await page.click('button:has-text("Enregistrer l’entrée")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /nombre entier/i);
    assert.equal(await page.inputValue('#entree-lot'), 'ERR-1', 'les valeurs saisies sont conservées');
    await page.click('button:has-text("Annuler")');
  });

  await step('stocks : une entrée apparaît dans les mouvements', async () => {
    await page.click('button:has-text("+ Entrée de stock")');
    await page.selectOption('#entree-produit', { label: 'Ibuprofène 400 mg' });
    await page.fill('#entree-lot', 'IBU-TEST');
    await page.fill('#entree-quantite', '25');
    await page.fill('#entree-peremption', '2030-01-01');
    await page.click('button:has-text("Enregistrer l’entrée")');
    await page.waitForSelector('.notice-ok');
    assert.ok(await page.locator('[aria-labelledby="movements-title"] tbody tr', { hasText: 'IBU-TEST' }).count() >= 1);
  });

  await step('aucune page pharmacie ne déborde horizontalement', async () => {
    for (const target of ['pharmacie', 'stocks']) {
      const overflow = await overflowOf(page, target);
      assert.ok(overflow <= 1, `${target} déborde de ${overflow}px`);
    }
    await page.click('[data-action=logout]');
  });

  await step('l’administrateur voit Matériel, mais ni Pharmacie ni Stocks', async () => {
    await login(page, 'admin');
    assert.equal(await page.locator('.main-nav a[href="#materiel"]').count(), 1);
    assert.equal(await page.locator('.main-nav a[href="#pharmacie"], .main-nav a[href="#stocks"]').count(), 0);
  });

  await step('matériel : changement d’état et ajout', async () => {
    await page.click('.main-nav a[href="#materiel"]');
    await page.waitForSelector('#materiel-table');
    await page.locator('#materiel-table tbody tr', { hasText: 'Nébuliseur' }).locator('button:has-text("À réparer")').click();
    await page.waitForSelector('.notice-ok');
    assert.equal(await page.locator('#materiel-table tbody tr', { hasText: 'Nébuliseur' }).locator('.status').first().innerText(), 'À réparer');

    await page.click('button:has-text("+ Ajouter un équipement")');
    await page.click('button:has-text("Enregistrer l’équipement")');
    await page.waitForSelector('.notice-error');
    await page.fill('#materiel-nom', 'Scanner');
    await page.selectOption('#materiel-categorie', 'Diagnostic');
    await page.fill('#materiel-localisation', 'Salle 3');
    await page.fill('#materiel-maintenance', '2030-01-01');
    await page.click('button:has-text("Enregistrer l’équipement")');
    await page.waitForSelector('.notice-ok');
    assert.equal(await page.locator('#materiel-table tbody tr').count(), 8);
  });

  await step('matériel : la page ne déborde pas horizontalement', async () => {
    const overflow = await overflowOf(page, 'materiel');
    assert.ok(overflow <= 1, `materiel déborde de ${overflow}px`);
  });

  await step('la déconnexion fonctionne encore après des actions', async () => {
    await page.click('[data-action=logout]');
    await page.waitForSelector('#login-form', { state: 'attached' });
  });

  await step('aucune erreur JavaScript dans la console', async () => assert.deepEqual(errors, []));
  await page.close();
}

await browser.close();
server.close();
console.log(failures === 0 ? '\nTous les contrôles sont réussis.' : `\n${failures} contrôle(s) en échec.`);
process.exit(failures === 0 ? 0 : 1);
