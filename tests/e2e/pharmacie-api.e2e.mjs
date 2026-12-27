// Test de parcours avec de FAUSSES réponses d'API qui imitent le vrai backend (routes de inventaire.routes.js).
// Il vérifie que les pages affichent les données de l'API (et non les données de démonstration),
// que les parcours entrée / sortie (FEFO) / péremption / matériel passent par l'API,
// et que les erreurs du serveur (422, 500) sont affichées sans fausse réussite.
// Préparation (une seule fois) :  npm install --no-save playwright   puis   npx playwright install chromium
// Lancement, depuis la racine du projet :  node tests/e2e/pharmacie-api.e2e.mjs
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'frontend');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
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
async function step(name, action) {
  try { await action(); console.log(`OK     ${name}`); } catch (error) { failures += 1; console.log(`ECHEC  ${name}\n       ${String(error.message).split('\n')[0]}`); }
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS' };
const ROLES = { pharmacie: 'Pharmacie', admin: 'Administrateur' };
const iso = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

// Faux backend en mémoire : mêmes noms de champs et mêmes messages que inventaire.service.js.
function createBackend() {
  const state = {
    produits: [
      { id: 1, reference: 'API-001', nom: 'Produit API Alpha', categorie: 'Antalgique', seuil_alerte: 50 },
      { id: 2, reference: 'API-002', nom: 'Produit API Beta', categorie: 'Consommable', seuil_alerte: 10 },
    ],
    lots: [
      { id: 1, produit_id: 1, numero_lot: 'A-PROCHE', quantite: 12, date_peremption: iso(20) },
      { id: 2, produit_id: 1, numero_lot: 'A-LOIN', quantite: 300, date_peremption: iso(300) },
      { id: 3, produit_id: 2, numero_lot: 'B-PERIME', quantite: 30, date_peremption: iso(-5) },
    ],
    mouvements: [], materiel: [
      { id: 1, designation: 'Scanner API', categorie: 'Diagnostic', localisation: 'Salle 9', etat: 'Bon état', prochaine_maintenance: iso(30), date_enregistrement: iso(-100) },
    ], operations: [], calls: [], failNext: null, failReads: null, nextId: 10,
    ordonnances: [
      { id: 1, patient_prenom: 'Awa', patient_nom: 'Diallo', medecin_nom: 'Dr Camara', date_ordonnance: iso(0), delivree: 0, lignes: [{ produit_id: 1, designation: 'Produit API Alpha', quantite: 4 }] },
      { id: 2, patient_prenom: 'Moussa', patient_nom: 'Keita', medecin_nom: 'Dr Camara', date_ordonnance: iso(0), delivree: 0, lignes: [{ produit_id: 2, designation: 'Produit API Beta', quantite: 1 }] },
      { id: 3, patient_prenom: 'Fanta', patient_nom: 'Sylla', medecin_nom: 'Dr Camara', date_ordonnance: iso(0), delivree: 0, lignes: [{ produit_id: 1, designation: 'Produit API Alpha', quantite: 5000 }] },
      { id: 4, patient_prenom: 'Déjà', patient_nom: 'Servi', medecin_nom: 'Dr Camara', date_ordonnance: iso(-3), delivree: 1, lignes: [{ produit_id: 1, designation: 'Produit API Alpha', quantite: 1 }] },
    ],
  };
  const dispo = (produitId) => state.lots.filter((l) => l.produit_id === produitId && l.date_peremption >= iso(0)).reduce((t, l) => t + l.quantite, 0);
  const json = (route, status, body) => route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body) });

  async function handler(route) {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api/, '');
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const body = JSON.parse(request.postData() || '{}');
    if (path === '/auth/login') {
      const role = ROLES[body.login];
      if (!role) return json(route, 401, { message: 'Identifiants incorrects.' });
      return json(route, 200, { token: 'jeton-test', user: { id: 1, login: body.login, name: `Test ${role}`, role } });
    }
    state.calls.push({ method: request.method(), path, auth: request.headers().authorization });
    if (state.failNext && request.method() !== 'GET') { const status = state.failNext; state.failNext = null; return json(route, status, { message: status === 500 ? 'Erreur interne du serveur.' : 'Refusé.' }); }

    if (state.failReads && request.method() === 'GET') return json(route, state.failReads, { message: 'Erreur simulée.' });

    if (path === '/ordonnances') return json(route, 200, { ordonnances: state.ordonnances.map(({ lignes, ...entete }) => entete), pagination: { page: 1, limite: 30, total: state.ordonnances.length } });
    const ordonnanceUrl = path.match(/^\/ordonnances\/(\d+)(\/delivrer)?$/);
    if (ordonnanceUrl) {
      const ordonnance = state.ordonnances.find((o) => o.id === Number(ordonnanceUrl[1]));
      if (!ordonnance) return json(route, 404, { message: 'Ordonnance introuvable.' });
      if (!ordonnanceUrl[2]) return json(route, 200, ordonnance);
      if (ordonnance.delivree) return json(route, 422, { message: 'Cette ordonnance a déjà été délivrée.' });
      for (const ligne of ordonnance.lignes) {
        const produit = state.produits.find((p) => p.id === ligne.produit_id);
        if (produit.categorie.toLowerCase() === 'consommable') return json(route, 422, { message: `${produit.nom} est un consommable : il ne peut pas être délivré à un patient.` });
      }
      for (const ligne of ordonnance.lignes) {
        if (dispo(ligne.produit_id) < ligne.quantite) return json(route, 422, { message: `Stock insuffisant pour ${ligne.designation} : sortie refusée.` });
      }
      for (const ligne of ordonnance.lignes) {
        let restant = ligne.quantite;
        for (const lot of state.lots.filter((l) => l.produit_id === ligne.produit_id && l.date_peremption >= iso(0) && l.quantite > 0).sort((a, b) => a.date_peremption.localeCompare(b.date_peremption))) {
          const sorti = Math.min(restant, lot.quantite); lot.quantite -= sorti; restant -= sorti;
          state.mouvements.unshift({ id: state.nextId++, lot_id: lot.id, numero_lot: lot.numero_lot, produit: state.produits.find((p) => p.id === lot.produit_id).nom, type_mouvement: 'Sortie', quantite: sorti, motif: `Vente - ORD-${ordonnance.id}`, utilisateur: 'Test', created_at: new Date().toISOString() });
        }
      }
      ordonnance.delivree = 1;
      return json(route, 200, { ...ordonnance, message: 'Ordonnance délivrée.' });
    }

    if (path === '/produits') return json(route, 200, state.produits.map((p) => ({ ...p, quantite_disponible: dispo(p.id) })));
    if (path === '/lots') return json(route, 200, state.lots.map((l) => ({ ...l, produit: state.produits.find((p) => p.id === l.produit_id).nom })));
    if (path === '/mouvements-stock') return json(route, 200, { page: 1, limite: 50, mouvements: state.mouvements });
    if (path === '/stock/entrees') {
      const lot = state.lots.find((l) => l.produit_id === Number(body.produit_id) && l.numero_lot === body.numero_lot);
      if (!/^\d+$/.test(String(body.quantite)) || Number(body.quantite) < 1) return json(route, 422, { message: 'La quantité doit être un entier positif.' });
      if (!body.date_peremption || body.date_peremption < iso(0)) return json(route, 422, { message: 'La date de péremption doit être valide et future.' });
      if (lot && lot.date_peremption !== body.date_peremption) return json(route, 422, { message: 'Ce lot existe déjà avec une autre date de péremption.' });
      const quantite = Number(body.quantite);
      let lotId;
      if (lot) { lot.quantite += quantite; lotId = lot.id; } else { lotId = state.nextId++; state.lots.push({ id: lotId, produit_id: Number(body.produit_id), numero_lot: body.numero_lot, quantite, date_peremption: body.date_peremption }); }
      state.mouvements.unshift({ id: state.nextId++, lot_id: lotId, numero_lot: body.numero_lot, produit: state.produits.find((p) => p.id === Number(body.produit_id)).nom, type_mouvement: 'Entrée', quantite, motif: 'Réception de stock', utilisateur: 'Test Pharmacie', created_at: new Date().toISOString() });
      return json(route, 201, { lot_id: lotId, quantite, message: 'Entrée de stock enregistrée.' });
    }
    if (path === '/stock/sorties') {
      const quantite = Number(body.quantite);
      const lots = state.lots.filter((l) => l.produit_id === Number(body.produit_id) && l.date_peremption >= iso(0) && l.quantite > 0).sort((a, b) => a.date_peremption.localeCompare(b.date_peremption));
      if (lots.reduce((t, l) => t + l.quantite, 0) < quantite) return json(route, 422, { message: 'La sortie dépasse le stock disponible.' });
      let restant = quantite;
      for (const lot of lots) {
        if (!restant) break;
        const sorti = Math.min(restant, lot.quantite);
        lot.quantite -= sorti; restant -= sorti;
        state.mouvements.unshift({ id: state.nextId++, lot_id: lot.id, numero_lot: lot.numero_lot, produit: state.produits.find((p) => p.id === lot.produit_id).nom, type_mouvement: 'Sortie', quantite: sorti, motif: body.motif, utilisateur: 'Test Pharmacie', created_at: new Date().toISOString() });
      }
      return json(route, 201, { message: 'Sortie de stock enregistrée.' });
    }
    if (path === '/materiel/operations') return json(route, 200, state.operations);
    if (path === '/materiel' && request.method() === 'GET') return json(route, 200, state.materiel);
    if (path === '/materiel' && request.method() === 'POST') {
      if (String(body.designation || '').trim().length < 2) return json(route, 422, { message: 'La désignation doit contenir entre 2 et 100 caractères.' });
      state.materiel.push({ id: state.nextId++, designation: body.designation, categorie: body.categorie, localisation: body.localisation, etat: 'Bon état', prochaine_maintenance: body.prochaine_maintenance, date_enregistrement: iso(0) });
      state.operations.unshift({ id: state.nextId++, materiel_id: 1, designation: body.designation, action: 'Équipement enregistré', utilisateur: 'Test Admin', created_at: new Date().toISOString() });
      return json(route, 201, { message: 'Équipement enregistré.' });
    }
    const etat = path.match(/^\/materiel\/(\d+)\/etat$/);
    if (etat && request.method() === 'PATCH') {
      const item = state.materiel.find((m) => m.id === Number(etat[1]));
      if (!item) return json(route, 404, { message: 'Équipement introuvable.' });
      if (!['Bon état', 'À réparer', 'En panne'].includes(body.etat)) return json(route, 422, { message: 'État du matériel invalide.' });
      item.etat = body.etat;
      state.operations.unshift({ id: state.nextId++, materiel_id: item.id, designation: item.designation, action: `État changé : ${body.etat}`, utilisateur: 'Test Admin', created_at: new Date().toISOString() });
      return json(route, 200, { id: item.id, etat: body.etat, message: 'État du matériel mis à jour.' });
    }
    return json(route, 404, { message: 'Route introuvable.' });
  }
  return { state, handler };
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
async function overflowOf(page, target) {
  await page.click(`.main-nav a[href="#${target}"]`);
  await page.waitForSelector('.page-intro');
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

for (const [label, viewport] of (process.env.SEUL ? [['ordinateur', { width: 1280, height: 800 }]] : [['ordinateur', { width: 1280, height: 800 }], ['tablette', { width: 768, height: 1024 }], ['téléphone', { width: 375, height: 700 }]])) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route(/cdn\.jsdelivr\.net/, (route) => route.abort());
  // runtime-config.js envoie le site vers le tunnel du chef : on le neutralise pour tester en local.
  await page.route(/runtime-config\.js/, (route) => route.fulfill({ contentType: 'text/javascript', body: "globalThis.localStorage?.setItem('clinicApi', '1');" }));
  const backend = createBackend();
  await page.route(/localhost:3000\/api\//, backend.handler);
  console.log(`\n=== API simulée — ${label} (${viewport.width} px) ===`);

  await step('pharmacie : le catalogue vient de l’API (pas des données de démonstration)', async () => {
    await login(page, 'pharmacie');
    await page.click('.main-nav a[href="#pharmacie"]');
    await page.waitForSelector('#catalogue-table');
    await page.waitForSelector('#catalogue-table tbody tr:has-text("Produit API Alpha")');
    assert.equal(await page.locator('#catalogue-table tbody tr').count(), 2);
    assert.equal(await page.locator('#catalogue-table tbody tr:has-text("Paracétamol")').count(), 0);
    assert.ok(backend.state.calls.every((c) => c.auth === 'Bearer jeton-test'), 'le jeton est envoyé à chaque appel');
    assert.ok(backend.state.calls.some((c) => c.path === '/produits') && backend.state.calls.some((c) => c.path === '/lots'));
  });

  await step('stocks : lots, lot périmé et quantité disponible affichés depuis l’API', async () => {
    await page.click('.main-nav a[href="#stocks"]');
    await page.waitForSelector('#lots-table');
    await page.waitForSelector('#lots-table tbody tr:has-text("A-PROCHE")');
    assert.equal(await page.locator('#lots-table tbody tr').count(), 3);
    assert.match(await page.locator('#lots-table tbody tr', { hasText: 'B-PERIME' }).innerText(), /périm/i);
  });

  await step('sortie : FEFO appliquée par l’API (le lot proche sort en premier)', async () => {
    await page.click('button:has-text("Sortie de stock")');
    await page.selectOption('#sortie-produit', { label: 'Produit API Alpha' });
    await page.fill('#sortie-quantite', '20');
    await page.fill('#sortie-motif', 'Casse');
    await page.click('button:has-text("Enregistrer la sortie")');
    await page.waitForSelector('.notice-ok');
    assert.equal(backend.state.lots.find((l) => l.numero_lot === 'A-PROCHE').quantite, 0);
    assert.equal(backend.state.lots.find((l) => l.numero_lot === 'A-LOIN').quantite, 292);
    assert.ok(backend.state.calls.some((c) => c.method === 'POST' && c.path === '/stock/sorties'));
  });

  await step('sortie : refus du serveur (422, stock changé entre-temps) affiché, sans fausse réussite', async () => {
    backend.state.lots.find((l) => l.numero_lot === 'A-LOIN').quantite = 3; // un autre poste a vidé le stock
    await page.click('button:has-text("Sortie de stock")');
    await page.selectOption('#sortie-produit', { label: 'Produit API Alpha' });
    await page.fill('#sortie-quantite', '100');
    await page.fill('#sortie-motif', 'Test');
    await page.click('button:has-text("Enregistrer la sortie")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /dépasse le stock disponible/);
    assert.equal(await page.locator('.notice-ok').count(), 0);
    await page.click('button:has-text("Annuler")');
  });

  await step('sortie : erreur 500 du serveur affichée, rien n’est modifié', async () => {
    backend.state.lots.find((l) => l.numero_lot === 'A-LOIN').quantite = 300;
    await page.click('button:has-text("Sortie de stock")');
    await page.selectOption('#sortie-produit', { label: 'Produit API Alpha' });
    await page.fill('#sortie-quantite', '5');
    await page.fill('#sortie-motif', 'Test 500');
    backend.state.failNext = 500;
    await page.click('button:has-text("Enregistrer la sortie")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /Erreur interne/);
    assert.equal(backend.state.lots.find((l) => l.numero_lot === 'A-LOIN').quantite, 300);
    await page.click('button:has-text("Annuler")');
  });

  await step('péremption : un produit dont tous les lots sont périmés ne peut pas sortir', async () => {
    await page.click('button:has-text("Sortie de stock")');
    await page.selectOption('#sortie-produit', { label: 'Produit API Beta' });
    await page.fill('#sortie-quantite', '1');
    await page.fill('#sortie-motif', 'Test');
    await page.click('button:has-text("Enregistrer la sortie")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /disponible \(0\)|dépasse/);
    await page.click('button:has-text("Annuler")');
  });

  await step('entrée : nouveau lot enregistré par l’API et visible dans les mouvements', async () => {
    await page.click('button:has-text("+ Entrée de stock")');
    await page.selectOption('#entree-produit', { label: 'Produit API Beta' });
    await page.fill('#entree-lot', 'B-NEUF');
    await page.fill('#entree-quantite', '40');
    await page.fill('#entree-peremption', iso(400));
    await page.click('button:has-text("Enregistrer l’entrée")');
    await page.waitForSelector('.notice-ok');
    assert.ok(backend.state.lots.some((l) => l.numero_lot === 'B-NEUF' && l.quantite === 40));
    await page.waitForSelector('[aria-labelledby="movements-title"] tbody tr:has-text("B-NEUF")');
  });

  await step('entrée : même lot avec une autre date refusé (422)', async () => {
    await page.click('button:has-text("+ Entrée de stock")');
    await page.selectOption('#entree-produit', { label: 'Produit API Beta' });
    await page.fill('#entree-lot', 'B-NEUF');
    await page.fill('#entree-quantite', '5');
    await page.fill('#entree-peremption', iso(500));
    await page.click('button:has-text("Enregistrer l’entrée")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /autre date de péremption/);
    await page.click('button:has-text("Annuler")');
  });

  await step('délivrance : on choisit une ordonnance, le patient est affiché, le serveur retire toutes les lignes', async () => {
    await page.click('.main-nav a[href="#pharmacie"]');
    await page.waitForSelector('#catalogue-table');
    assert.equal(await page.locator('#delivrance-reference').count(), 0, 'plus de saisie libre en mode API');
    await page.click('button:has-text("Délivrer une ordonnance")');
    await page.waitForSelector('#delivrance-ordonnance option:has-text("Awa Diallo")', { state: 'attached' });
    const options = await page.locator('#delivrance-ordonnance option').allInnerTexts();
    assert.equal(options.some((texte) => texte.includes('Déjà Servi')), false, 'une ordonnance déjà délivrée n’est pas proposée');
    const avant = backend.state.lots.find((l) => l.numero_lot === 'A-LOIN').quantite;
    await page.selectOption('#delivrance-ordonnance', { label: options.find((texte) => texte.includes('Awa Diallo')) });
    await page.click('button:has-text("Valider la délivrance")');
    await page.waitForSelector('.notice-ok');
    assert.equal(backend.state.lots.find((l) => l.numero_lot === 'A-LOIN').quantite, avant - 4);
    assert.ok(backend.state.calls.some((c) => c.method === 'POST' && c.path === '/ordonnances/1/delivrer'));
    assert.equal(backend.state.ordonnances[0].delivree, 1);
  });

  await step('délivrance : une ordonnance de consommable est refusée par le serveur', async () => {
    await page.click('button:has-text("Délivrer une ordonnance")');
    await page.waitForSelector('#delivrance-ordonnance option:has-text("Moussa Keita")', { state: 'attached' });
    await page.selectOption('#delivrance-ordonnance', { label: (await page.locator('#delivrance-ordonnance option').allInnerTexts()).find((texte) => texte.includes('Moussa Keita')) });
    await page.click('button:has-text("Valider la délivrance")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /consommable/);
    assert.equal(backend.state.ordonnances[1].delivree, 0);
    await page.click('button:has-text("Annuler")');
  });

  await step('délivrance : stock insuffisant → refus, rien n’est retiré', async () => {
    const avant = backend.state.lots.find((l) => l.numero_lot === 'A-LOIN').quantite;
    await page.click('button:has-text("Délivrer une ordonnance")');
    await page.waitForSelector('#delivrance-ordonnance option:has-text("Fanta Sylla")', { state: 'attached' });
    await page.selectOption('#delivrance-ordonnance', { label: (await page.locator('#delivrance-ordonnance option').allInnerTexts()).find((texte) => texte.includes('Fanta Sylla')) });
    await page.click('button:has-text("Valider la délivrance")');
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /Stock insuffisant/);
    assert.equal(backend.state.lots.find((l) => l.numero_lot === 'A-LOIN').quantite, avant);
    await page.click('button:has-text("Annuler")');
  });

  await step('aucune page pharmacie ne déborde (API simulée)', async () => {
    for (const target of ['pharmacie', 'stocks']) {
      const overflow = await overflowOf(page, target);
      assert.ok(overflow <= 1, `${target} déborde de ${overflow}px`);
    }
    await page.click('[data-action=logout]');
  });

  await step('matériel : la liste vient de l’API', async () => {
    await login(page, 'admin');
    await page.click('.main-nav a[href="#materiel"]');
    await page.waitForSelector('#materiel-table tbody tr:has-text("Scanner API")');
    assert.equal(await page.locator('#materiel-table tbody tr').count(), 1);
  });

  await step('matériel : changement d’état et ajout enregistrés par l’API, historique mis à jour', async () => {
    await page.locator('#materiel-table tbody tr', { hasText: 'Scanner API' }).locator('button:has-text("En panne")').click();
    await page.waitForSelector('.notice-ok');
    assert.equal(backend.state.materiel[0].etat, 'En panne');
    await page.click('button:has-text("+ Ajouter un équipement")');
    await page.fill('#materiel-nom', 'Moniteur API');
    await page.selectOption('#materiel-categorie', 'Diagnostic');
    await page.fill('#materiel-localisation', 'Salle 4');
    await page.fill('#materiel-maintenance', iso(90));
    await page.click('button:has-text("Enregistrer l’équipement")');
    await page.waitForSelector('.notice-ok');
    assert.equal(backend.state.materiel.length, 2);
    assert.ok(backend.state.calls.some((c) => c.method === 'PATCH' && c.path === '/materiel/1/etat'));
  });

  await step('matériel : erreur 500 affichée, aucune fausse réussite', async () => {
    backend.state.failNext = 500;
    await page.locator('#materiel-table tbody tr', { hasText: 'Scanner API' }).locator('button:has-text("Remettre en bon état")').click();
    await page.waitForSelector('.notice-error');
    assert.match(await page.locator('.notice-error').innerText(), /Erreur interne/);
    assert.equal(backend.state.materiel[0].etat, 'En panne');
  });

  await step('matériel : la page ne déborde pas (API simulée)', async () => {
    const overflow = await overflowOf(page, 'materiel');
    assert.ok(overflow <= 1, `materiel déborde de ${overflow}px`);
  });

  for (const status of [401, 403, 500]) {
    await step(`erreur ${status} du serveur : bandeau d’erreur, aucune donnée de démonstration (matériel)`, async () => {
      backend.state.failReads = status;
      await page.reload();
      await page.waitForSelector('[data-server-error]');
      assert.match(await page.locator('[data-server-error]').innerText(), new RegExp(`erreur ${status}`));
      assert.equal(await page.locator('#materiel-table tbody tr').count(), 0);
      assert.equal(await page.locator('#materiel-table tbody tr:has-text("Échographe")').count(), 0);
      backend.state.failReads = null;
    });
  }

  await step('erreur 500 : les écritures sont bloquées, pas de fausse réussite locale (matériel)', async () => {
    backend.state.failReads = 500;
    await page.reload();
    await page.waitForSelector('[data-server-error]');
    const avant = backend.state.materiel.length;
    await page.click('button:has-text("+ Ajouter un équipement")');
    await page.fill('#materiel-nom', 'Fantôme local');
    await page.selectOption('#materiel-categorie', 'Diagnostic');
    await page.fill('#materiel-localisation', 'Salle 1');
    await page.fill('#materiel-maintenance', iso(90));
    await page.click('button:has-text("Enregistrer l’équipement")');
    await page.waitForSelector('.notice-error');
    assert.equal(await page.locator('.notice-ok').count(), 0);
    assert.equal(backend.state.materiel.length, avant);
    backend.state.failReads = null;
  });

  await step('erreur 403 : stocks et pharmacie affichent l’erreur, catalogue vide', async () => {
    await page.click('[data-action=logout]');
    await login(page, 'pharmacie');
    backend.state.failReads = 403;
    await page.reload();
    await page.click('.main-nav a[href="#pharmacie"]');
    await page.waitForSelector('[data-server-error]');
    assert.equal(await page.locator('#catalogue-table tbody tr').count(), 0);
    assert.equal(await page.locator('#catalogue-table tbody tr:has-text("Paracétamol")').count(), 0);
    await page.click('.main-nav a[href="#stocks"]');
    await page.waitForSelector('[data-server-error]');
    assert.equal(await page.locator('#lots-table tbody tr').count(), 0);
    backend.state.failReads = null;
  });

  await step('aucune erreur JavaScript dans la console', async () => assert.deepEqual(errors, []));
  await page.close();
}

await browser.close();
server.close();
console.log(failures === 0 ? '\nTous les contrôles sont réussis.' : `\n${failures} contrôle(s) en échec.`);
process.exit(failures === 0 ? 0 : 1);
