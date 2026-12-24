// ordonnances.js — page « Ordonnances » (cahier 7.6)
import { contexte, peutVoir, peutEcrire } from '../medical-commun/acces.js';
import { coque, E, badge, barre, tableau, filtrer, kv, kvPaires, enveloppe, accesRefuse, ouvrir, fermer, message, champs, lireChamps, enregistrer, rafraichir } from '../medical-commun/ui.js';
import { bandeauApi } from '../../services/api-medical.js';
import { D, dt, trouver, nomPatient, nomMedecin, nomProduit, ordoVisibles, consultVisibles, stockProduit, estDelivree, creerOrdonnance, delivrer, journaliser } from '../../services/donnees-demo.js';

const PAGE = 'ordonnances';
const etat = { user: null, q: '' };

const COLS = [
  ['N°', (o) => 'ORD-' + o.id], ['Date', (o) => dt(o.date)],
  ['Patient', (o) => E(nomPatient(trouver('consult', o.cons).pat))],
  ['Prescripteur', (o) => E(nomMedecin(trouver('consult', o.cons).med))],
  ['Lignes', (o) => o.lignes.length],
  ['Sortie de stock', (o) => badge(estDelivree(o.id) ? 'Sortie enregistrée' : 'À préparer')]
];

function contenu() {
  const ctx = contexte(etat.user);
  const lignes = filtrer(COLS, ordoVisibles(ctx), etat.q);
  return bandeauApi() + barre({ q: etat.q, ecrire: peutEcrire(PAGE, etat.user) }) + tableau({ cols: COLS, lignes, actions: null });
}
const maj = () => rafraichir(PAGE, contenu());

export function renderOrdonnancesPage(user) {
  etat.user = user; etat.q = '';
  return coque(user, PAGE, 'Ordonnances', enveloppe(PAGE, peutVoir(PAGE, user) ? contenu() : accesRefuse()));
}

const optionsProduits = () => D.produit.map((p) => [p.id, p.des]);
const champsOrdonnance = (ctx) => {
  const cons = consultVisibles(ctx).map((c) => [c.id, `${dt(c.date)} – ${nomPatient(c.pat)}`]);
  return [
    { n: 'cons', l: 'Consultation', t: 'select', num: true, o: cons.length ? cons : [[0, 'Aucune consultation']] },
    { n: 'prod', l: 'Produit prescrit', t: 'select', num: true, o: optionsProduits() },
    { n: 'duree', l: 'Durée' }, { n: 'qte', l: 'Quantité', t: 'number' },
    { n: 'prod2', l: '2e produit', t: 'select', num: true, req: false, o: [[0, '—'], ...optionsProduits()] },
    { n: 'duree2', l: 'Durée du 2e produit', req: false },
    { n: 'qte2', l: 'Quantité du 2e produit', t: 'number', req: false }
  ];
};

function formulaire() {
  ouvrir(PAGE, `<h2>Nouveau – Ordonnances</h2>${champs(champsOrdonnance(contexte(etat.user)))}` +
    '<button class="btn w" data-act="enregistrer">Enregistrer</button><button class="btn s w" data-act="fermer">Annuler</button>');
}

function sauver(zone) {
  const ctx = contexte(etat.user);
  const o = lireChamps(zone, champsOrdonnance(ctx));
  if (!o) return;
  try { creerOrdonnance(o); } catch (e) { return message(PAGE, e.message); }
  journaliser(ctx, 'Création : Ordonnances');
  fermer(); maj();
}

// Détail : le pharmacien voit le stock de chaque ligne (jamais le diagnostic)
function detail(id) {
  const ctx = contexte(etat.user);
  const o = ordoVisibles(ctx).find((x) => x.id === id);
  if (!o) return;
  const lignes = o.lignes.map((l) => {
    const stock = stockProduit(l.prod);
    const pharma = ctx.role === 'pharma' ? ` <span class="b ${stock >= l.qte ? 'ok' : 'ba'}">Stock : ${stock}</span>` : '';
    return `<p>${E(nomProduit(l.prod))} – ${l.qte} unités – ${E(l.duree)}${pharma}</p>`;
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
  const c = trouver('consult', o.cons);
  fermer();
  ouvrir(PAGE, `<div class="paper med-print"><h2>ORDONNANCE ORD-${id}</h2>` +
    kvPaires([['Date', dt(o.date)], ['Patient', E(nomPatient(c.pat))], ['Médecin', E(nomMedecin(c.med))]]) +
    `<table><tr><th>Produit</th><th>Quantité</th><th>Durée</th></tr>${o.lignes.map((l) =>
      `<tr><td>${E(nomProduit(l.prod))}</td><td>${l.qte}</td><td>${E(l.duree)}</td></tr>`).join('')}</table></div>` +
    '<button class="btn w noprint" data-act="imprimer">Imprimer</button>' +
    '<button class="btn s w noprint" data-act="fermer">Fermer</button>');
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
    fermer();
    try { delivrer(id, ctx); } catch (e) { return message(PAGE, e.message); }
    message(PAGE, 'Sortie de stock enregistrée (lots les plus proches de la péremption utilisés en priorité). Le personnel financier peut maintenant facturer.');
    return maj();
  }
  if (!peutEcrire(PAGE, etat.user)) return; // sécurité : seul le médecin peut créer
  if (act === 'nouveau') return formulaire();
  if (act === 'enregistrer') return sauver(zone);
});