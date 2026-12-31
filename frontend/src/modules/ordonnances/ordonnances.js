// ordonnances.js — page « Ordonnances » (cahier 7.6)
import { contexte, peutVoir, peutEcrire } from '../medical-commun/acces.js';
import { coque, E, badge, barre, tableau, filtrer, kv, kvPaires, enveloppe, accesRefuse, ouvrir, fermer, message, champs, lireChamps, enregistrer, rafraichir } from '../medical-commun/ui.js';
import { apiActive, ecrire, synchroniser, chargerOrdonnance } from '../../services/api-medical.js';
import { D, dt, trouver, nomPatient, nomMedecin, nomProduit, ordoVisibles, consultVisibles, stockProduit, estDelivree, creerOrdonnance, delivrer, journaliser } from '../../services/donnees-demo.js';

const PAGE = 'ordonnances';
const etat = { user: null, q: '' };

const consultDe = (o) => trouver('consult', o.cons) || {};
// nom d'un produit prescrit : la désignation écrite sur la ligne sert si le produit n'est pas dans la liste
const nomLigne = (l) => { const n = nomProduit(l.prod); return n === '—' && l.des ? l.des : n; };

const COLS = [
  ['N°', (o) => 'ORD-' + o.id], ['Date', (o) => dt(o.date)],
  ['Patient', (o) => E(nomPatient(consultDe(o).pat))],
  ['Prescripteur', (o) => E(nomMedecin(consultDe(o).med))],
  ['Lignes', (o) => (o.detailCharge === false ? '—' : o.lignes.length)], // en mode API, les lignes arrivent à l'ouverture du détail
  ['Sortie de stock', (o) => badge(estDelivree(o.id) ? 'Sortie enregistrée' : 'À préparer')]
];

function contenu() {
  const ctx = contexte(etat.user);
  const lignes = filtrer(COLS, ordoVisibles(ctx), etat.q);
  return barre({ q: etat.q, ecrire: peutEcrire(PAGE, etat.user) }) + tableau({ cols: COLS, lignes, actions: null });
}
const maj = () => rafraichir(PAGE, contenu());

// Mode API : le médecin charge ses consultations (pour prescrire), le pharmacien seulement les ordonnances et le stock
const aCharger = () => (contexte(etat.user).role === 'med' ? ['consultations', 'ordonnances', 'produits'] : ['ordonnances', 'produits']);
function synchro() {
  if (!apiActive() || !peutVoir(PAGE, etat.user)) return;
  const attente = synchroniser(aCharger());
  maj(); // affiche « Chargement… » tout de suite
  attente.then((e) => { maj(); if (e) message(PAGE, e); });
}

export function renderOrdonnancesPage(user) {
  etat.user = user; etat.q = '';
  setTimeout(synchro, 0);
  return coque(user, PAGE, 'Ordonnances', enveloppe(PAGE, peutVoir(PAGE, user) ? contenu() : accesRefuse()));
}

const optionsProduits = () => D.produit.map((p) => [p.id, p.des]);
const champsOrdonnance = (ctx) => {
  const cons = consultVisibles(ctx).map((c) => [c.id, `${dt(c.date)} – ${nomPatient(c.pat)}`]);
  return [
    { n: 'cons', l: 'Consultation', t: 'select', num: true, o: cons.length ? cons : [[0, 'Aucune consultation']] },
    { n: 'prod', l: 'Produit prescrit', t: 'select', num: true, o: optionsProduits() },
    { n: 'duree', l: 'Façon de prendre', ph: 'ex : 2 comprimés, 3 fois par jour', ml: 60 },
    { n: 'qte', l: 'Quantité', t: 'number', entier: true, min: '1', max: '1000' },
    { n: 'prod2', l: '2e produit', t: 'select', num: true, req: false, o: [[0, '—'], ...optionsProduits()] },
    { n: 'duree2', l: 'Façon de prendre du 2e produit', req: false, ph: 'ex : 1 sachet, le soir', ml: 60 },
    { n: 'qte2', l: 'Quantité du 2e produit', t: 'number', req: false, entier: true, min: '1', max: '1000' }
  ];
};

function formulaire() {
  ouvrir(PAGE, `<h2>Nouveau – Ordonnances</h2>${champs(champsOrdonnance(contexte(etat.user)))}` +
    '<button class="btn w" data-act="enregistrer">Enregistrer</button><button class="btn s w" data-act="fermer">Annuler</button>');
}

const quantiteValide = (q) => Number.isInteger(Number(q)) && Number(q) >= 1 && Number(q) <= 1000;

async function sauver(zone) {
  const ctx = contexte(etat.user);
  const o = lireChamps(zone, champsOrdonnance(ctx));
  if (!o) return;
  try {
    if (!quantiteValide(o.qte) || (o.prod2 && o.qte2 && !quantiteValide(o.qte2))) throw Error('La quantité doit être un entier entre 1 et 1000.');
    if (apiActive()) { // le serveur vérifie la consultation, les produits et écrit le journal
      const bouton = zone.querySelector('[data-act="enregistrer"]');
      if (bouton) { bouton.disabled = true; bouton.textContent = 'Enregistrement…'; } // attente du serveur : évite aussi le double clic
      await ecrire.ordonnance(o);
      await synchroniser(aCharger());
    } else {
      creerOrdonnance(o);
      journaliser(ctx, 'Création : Ordonnances');
    }
  } catch (e) {
    const b = zone.querySelector('[data-act="enregistrer"]'); // le bouton redevient utilisable pour corriger et réessayer
    if (b) { b.disabled = false; b.textContent = 'Enregistrer'; }
    return message(PAGE, e.message);
  }
  fermer(); maj();
}

// Détail : le pharmacien voit le stock de chaque ligne (jamais le diagnostic)
async function detail(id) {
  const ctx = contexte(etat.user);
  let o = ordoVisibles(ctx).find((x) => x.id === id);
  if (!o) return;
  if (apiActive() && o.detailCharge === false) { // les lignes ne sont pas dans la liste du serveur : on les demande
    try { await chargerOrdonnance(id); } catch (e) { return message(PAGE, e.message); }
    o = ordoVisibles(ctx).find((x) => x.id === id);
    if (!o) return;
  }
  const lignes = o.lignes.map((l) => {
    const stock = stockProduit(l.prod);
    const stockConnu = !apiActive() || trouver('produit', l.prod)?.stock != null; // le serveur peut ne pas donner le stock
    const pharma = ctx.role === 'pharma' && stockConnu ? ` <span class="b ${stock >= l.qte ? 'ok' : 'ba'}">Stock : ${stock}</span>` : '';
    return `<p>${E(nomLigne(l))} – ${l.qte} unités – ${E(l.duree)}${pharma}</p>`;
  }).join('');
  const sortie = ctx.role === 'pharma' && !estDelivree(id)
    ? `<button class="btn w" data-act="delivrer" data-id="${id}">Enregistrer la sortie de stock</button>` : '';
  ouvrir(PAGE, `<h2>Ordonnances</h2>${kv(COLS, o)}<h3>Lignes d’ordonnance</h3>${lignes}${sortie}` +
    `<button class="btn s w" data-act="apercu" data-id="${id}">Aperçu à imprimer</button>` +
    '<button class="btn s w" data-act="fermer">Fermer</button>');
}

// Aperçu imprimable (cahier 7.6) : le bouton Imprimer n'imprime que la feuille
function apercu(id) {
  const ctx = contexte(etat.user);
  const o = ordoVisibles(ctx).find((x) => x.id === id);
  if (!o) return;
  const c = consultDe(o);
  fermer();
  ouvrir(PAGE, `<div class="paper med-print"><h2>ORDONNANCE ORD-${id}</h2>` +
    kvPaires([['Date', dt(o.date)], ['Patient', E(nomPatient(c.pat))], ['Médecin', E(nomMedecin(c.med))]]) +
    `<table><tr><th>Produit</th><th>Quantité</th><th>Façon de prendre</th></tr>${o.lignes.map((l) =>
      `<tr><td>${E(nomLigne(l))}</td><td>${l.qte}</td><td>${E(l.duree)}</td></tr>`).join('')}</table></div>` +
    '<button class="btn w noprint" data-act="imprimer">Imprimer</button>' +
    '<button class="btn s w noprint" data-act="fermer">Fermer</button>');
}

async function livrerSurServeur(id) {
  try {
    await ecrire.delivrer(id);
    await synchroniser(aCharger());
  } catch (e) { fermer(); return message(PAGE, e.message); }
  fermer();
  message(PAGE, 'Sortie de stock enregistrée (lots les plus proches de la péremption utilisés en priorité). Le personnel financier peut maintenant facturer.');
  maj();
}

enregistrer(PAGE, (act, el, zone) => {
  const ctx = contexte(etat.user);
  if (act === 'search') { etat.q = el.value; return maj(); }
  if (act === 'detail') return detail(+el.dataset.id);
  if (act === 'apercu') return apercu(+el.dataset.id);
  if (act === 'imprimer') return window.print();
  if (act === 'delivrer') { // seulement le responsable de pharmacie
    const id = +el.dataset.id;
    if (ctx.role !== 'pharma' || estDelivree(id)) return;
    if (apiActive()) { // le serveur retire le stock lui-même, tout ou rien : la page ne fait aucune sortie
      el.disabled = true; el.textContent = 'Envoi…'; // attente du serveur : évite le double clic
      return livrerSurServeur(id);
    }
    fermer();
    try { delivrer(id, ctx); } catch (e) { return message(PAGE, e.message); }
    message(PAGE, 'Sortie de stock enregistrée (lots les plus proches de la péremption utilisés en priorité). Le personnel financier peut maintenant facturer.');
    return maj();
  }
  if (!peutEcrire(PAGE, etat.user)) return; // sécurité : seul le médecin peut créer
  if (act === 'nouveau') return formulaire();
  if (act === 'enregistrer') return sauver(zone);
});