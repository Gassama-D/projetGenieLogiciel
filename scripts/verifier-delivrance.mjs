// Vérifie la délivrance d'ordonnance « tout ou rien » sur une base de TEST (jamais sur la base de développement).
// Le script crée ses propres produits, stocks et ordonnances, puis contrôle : refus complet si un produit manque,
// délivrance réussie, ordonnance déjà délivrée, ordonnance inconnue ou vide, et deux délivrances simultanées.
//
// Usage, depuis le dossier backend, avec DB_NAME=clinique_test dans backend\.env :
//   node ..\scripts\verifier-delivrance.mjs [--rapport ..\database\preuve-delivrance.md]
import { writeFileSync } from 'node:fs';
import { env } from '../backend/src/config/env.js';
import { db } from '../backend/src/config/database.js';
import { delivrerOrdonnance } from '../backend/src/services/delivrance.service.js';
import { obtenirOrdonnance } from '../backend/src/services/ordonnances.service.js';

if (!/_test$/.test(String(env.db.name))) {
  console.error(`Refusé : la base « ${env.db.name} » n'est pas une base de test (son nom doit finir par _test).`);
  console.error('Mettez DB_NAME=clinique_test dans backend\\.env après avoir lancé scripts\\charger-base.mjs.');
  process.exit(1);
}

const indexRapport = process.argv.indexOf('--rapport');
const fichierRapport = indexRapport >= 0 ? process.argv[indexRapport + 1] : null;

const resultats = [];
let echecs = 0;
function noter(statut, titre, detail = '') {
  resultats.push({ statut, titre, detail });
  if (statut === 'ECHEC') echecs += 1;
  console.log(`[${statut}] ${titre}${detail ? ` - ${detail}` : ''}`);
}
function verifier(condition, titre, detail = '') {
  noter(condition ? 'OK' : 'ECHEC', titre, condition ? '' : detail);
}

// Résultat d'une délivrance : { ok: true, ordonnance } ou { ok: false, status, message }.
async function essayer(id) {
  try {
    return { ok: true, ordonnance: await delivrerOrdonnance(id, { id: 6, role: 'Responsable de pharmacie' }) };
  } catch (erreur) {
    return { ok: false, status: erreur.status, message: erreur.message };
  }
}

const marque = Date.now();
async function creerProduit(lettre, quantite) {
  const [produit] = await db.query('INSERT INTO produits (reference, nom, seuil_alerte) VALUES (?, ?, 0)', [
    `DELIV-${lettre}-${marque}`,
    `Produit ${lettre} de test`,
  ]);
  await db.query("INSERT INTO lots (produit_id, numero_lot, quantite, date_peremption) VALUES (?, ?, ?, '2031-01-01')", [
    produit.insertId,
    `LOT-${lettre}-${marque}`,
    quantite,
  ]);
  return produit.insertId;
}
async function creerOrdonnance(consultationId, lignes) {
  const [ordonnance] = await db.query("INSERT INTO ordonnances (consultation_id, date_ordonnance) VALUES (?, CURDATE())", [consultationId]);
  for (const [produitId, quantite] of lignes) {
    await db.query("INSERT INTO lignes_ordonnance (ordonnance_id, produit_id, designation, quantite) VALUES (?, ?, 'ligne de test', ?)", [
      ordonnance.insertId,
      produitId,
      quantite,
    ]);
  }
  return ordonnance.insertId;
}
async function stock(produitId) {
  const [[ligne]] = await db.query('SELECT COALESCE(SUM(quantite), 0) AS n FROM lots WHERE produit_id = ?', [produitId]);
  return Number(ligne.n);
}
async function mouvements(ordonnanceId) {
  const [[ligne]] = await db.query("SELECT COUNT(*) AS n FROM mouvements_stock WHERE type_mouvement = 'Sortie' AND motif = ?", [`Vente - ORD-${ordonnanceId}`]);
  return Number(ligne.n);
}

let version = '';
try {
  [[{ version }]] = await db.query('SELECT VERSION() AS version');
  const [[consultation]] = await db.query('SELECT id FROM consultations ORDER BY id LIMIT 1');
  if (!consultation) throw new Error('Aucune consultation : chargez data_test.sql.');

  const produitA = await creerProduit('A', 10);
  const produitB = await creerProduit('B', 2);

  // 1. Tout ou rien : B manque (5 demandés, 2 en stock), donc A ne doit pas sortir non plus.
  const refusee = await creerOrdonnance(consultation.id, [[produitA, 3], [produitB, 5]]);
  const essai1 = await essayer(refusee);
  verifier(!essai1.ok && essai1.status === 422 && /^Stock insuffisant pour Produit B de test : sortie refusée\.$/.test(essai1.message),
    'Un produit manque : la délivrance est refusée avec le message « Stock insuffisant pour <produit> : sortie refusée. »', essai1.message);
  verifier((await stock(produitA)) === 10 && (await stock(produitB)) === 2, 'Rien n’est retiré du stock (le 1er produit n’est pas sorti)');
  verifier((await mouvements(refusee)) === 0, 'Aucun mouvement de stock n’est enregistré');
  verifier(Number((await obtenirOrdonnance(refusee)).delivree) === 0, 'L’ordonnance reste « non délivrée » (delivree = 0)');

  // 2. Délivrance réussie
  const reussie = await creerOrdonnance(consultation.id, [[produitA, 3], [produitB, 1]]);
  const essai2 = await essayer(reussie);
  verifier(essai2.ok && Number(essai2.ordonnance.delivree) === 1, 'Délivrance réussie : l’ordonnance est renvoyée avec delivree = 1', essai2.message);
  verifier((await stock(produitA)) === 7 && (await stock(produitB)) === 1, 'Les deux produits sont sortis du stock (10 → 7 et 2 → 1)');
  verifier((await mouvements(reussie)) === 2, 'Deux mouvements de sortie sont enregistrés avec le motif de l’ordonnance');

  // 3. Une ordonnance ne se délivre qu'une fois
  const essai3 = await essayer(reussie);
  verifier(!essai3.ok && essai3.status === 422 && /déjà été délivrée/.test(essai3.message), 'Une ordonnance déjà délivrée est refusée (422)', essai3.message);
  verifier((await stock(produitA)) === 7 && (await stock(produitB)) === 1, 'La seconde tentative ne retire rien du stock');

  // 4. Après réapprovisionnement, l'ordonnance refusée au départ peut être délivrée (l'échec n'avait rien consommé)
  await db.query("UPDATE lots SET quantite = quantite + 10 WHERE produit_id = ?", [produitB]);
  const essai4 = await essayer(refusee);
  verifier(essai4.ok && (await stock(produitA)) === 4 && (await stock(produitB)) === 6, 'Après réapprovisionnement, l’ordonnance refusée est délivrée (A : 7 → 4, B : 11 → 6)', essai4.message);

  // 5. Ordonnance inconnue ou vide
  const essai5 = await essayer(999999);
  verifier(!essai5.ok && essai5.status === 404, 'Ordonnance inconnue : 404', essai5.message);
  const vide = await creerOrdonnance(consultation.id, []);
  const essai6 = await essayer(vide);
  verifier(!essai6.ok && essai6.status === 422, 'Ordonnance sans ligne : 422', essai6.message);

  // 6. Deux délivrances simultanées de la même ordonnance : une seule doit réussir
  const simultanee = await creerOrdonnance(consultation.id, [[produitA, 1]]);
  const avant = await stock(produitA);
  const [essaiX, essaiY] = await Promise.all([essayer(simultanee), essayer(simultanee)]);
  verifier([essaiX, essaiY].filter((essai) => essai.ok).length === 1, 'Deux délivrances simultanées : une seule réussit', `${essaiX.ok} / ${essaiY.ok}`);
  verifier((await stock(produitA)) === avant - 1, 'Le stock n’est retiré qu’une seule fois');
} catch (erreur) {
  noter('ECHEC', 'Erreur pendant la vérification', erreur.message);
} finally {
  await db.end();
}

const ok = resultats.filter((resultat) => resultat.statut === 'OK').length;
console.log(`\nBilan : ${ok} vérifications réussies, ${echecs} échec(s).`);
if (fichierRapport) {
  const lignes = [
    '# Preuve d\'exécution : délivrance d\'ordonnance « tout ou rien »',
    '',
    `- Date : ${new Date().toISOString().slice(0, 16).replace('T', ' ')} (UTC)`,
    `- Serveur : ${version}`,
    `- Base : \`${env.db.name}\``,
    `- Bilan : ${ok} vérifications réussies, ${echecs} échec(s)`,
    '',
    '| Résultat | Vérification | Détail |',
    '|---|---|---|',
    ...resultats.map((resultat) => `| ${resultat.statut} | ${resultat.titre} | ${resultat.detail} |`),
    '',
  ];
  writeFileSync(fichierRapport, lignes.join('\n'), 'utf8');
  console.log(`Rapport écrit dans ${fichierRapport}`);
}
process.exitCode = echecs > 0 ? 1 : 0;
