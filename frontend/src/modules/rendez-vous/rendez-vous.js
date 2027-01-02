// rendez-vous.js — page « Rendez-vous » (cahier 7.5)
import { contexte, peutVoir, peutEcrire } from '../medical-commun/acces.js';
import { coque, E, hFr, badge, bouton, barre, tableau, filtrer, kv, enveloppe, accesRefuse, ouvrir, fermer, message, champs, lireChamps, enregistrer, rafraichir } from '../medical-commun/ui.js';
import { apiActive, ecrire, synchroniser } from '../../services/api-medical.js';
import { D, dt, aujourdhui, trouver, nomPatient, nomMedecin, rdvVisibles, reprogramme, annuleParMedecin, verifierRdv, creerRdv, modifierRdv, confirmerRdv, annulerRdv, validerAnnulation, refuserAnnulation, journaliser } from '../../services/donnees-demo.js';

const PAGE = 'rendez-vous';
const etat = { user: null, q: '', pre: {} }; // pre = valeurs proposées pour une reprogrammation

// Colonnes (le motif est caché au Directeur général ; l'annulation est simplifiée pour le patient)
const colonnes = (ctx) => [
  ['Date', (r) => dt(r.date)], ['Heure', (r) => E(hFr(r.heure))],
  ['Patient', (r) => E(nomPatient(r.pat))], ['Médecin', (r) => E(nomMedecin(r.med))],
  ['Motif', (r) => ctx.role === 'dg' ? '🔒 Confidentiel' : E(r.motif)],
  ['Statut', (r) => badge(r.statut)],
  ['Annulation', (r) => annulation(r, ctx)]
];
function annulation(r, ctx) {
  if (!r.ann) return '—';
  const suite = reprogramme(r) ? ' · reprogrammé' : '';
  if (ctx.role === 'pat' && r.ann.role !== 'Patient') // le patient ne voit pas le motif du médecin
    return `Annulé pour une raison de service<br><span class="mu">La clinique vous contactera pour un nouveau rendez-vous${suite}</span>`;
  return `${E(r.ann.mot)}<br><span class="mu">${E(r.ann.par)} · ${r.ann.quand}${suite}</span>`;
}

// Qui peut faire quoi sur un rendez-vous (mêmes règles que la maquette)
const REGLES = {
  modifier: (r, c) => c.role === 'pat' ? r.statut === 'Demandé' : c.role === 'accueil' && ['Demandé', 'Confirmé'].includes(r.statut),
  confirmer: (r, c) => c.role === 'accueil' && r.statut === 'Demandé',
  annuler: (r, c) => c.role === 'pat' ? r.statut === 'Demandé' : ['Demandé', 'Confirmé'].includes(r.statut),
  demander: (r, c) => c.role === 'pat' && r.statut === 'Confirmé',
  valider: (r, c) => c.role === 'accueil' && r.statut === 'Annulation demandée',
  refuser: (r, c) => c.role === 'accueil' && r.statut === 'Annulation demandée',
  reprogrammer: (r, c) => c.role === 'accueil' && r.statut === 'Annulé' && annuleParMedecin(r) && !reprogramme(r)
};
const LIBELLES = { modifier: 'Modifier', confirmer: 'Confirmer', annuler: 'Annuler', demander: 'Demander l’annulation', valider: 'Valider l’annulation', refuser: 'Refuser l’annulation', reprogrammer: 'Reprogrammer' };
const boutons = (r, c) => Object.keys(REGLES).filter((a) => REGLES[a](r, c)).map((a) => bouton(LIBELLES[a], a, r.id)).join(' ');

// Bandeau pour l'accueil : demandes d'annulation et rendez-vous à reprogrammer
function alertes(ctx) {
  if (ctx.role !== 'accueil') return '';
  const a = D.rdv.filter((r) => r.statut === 'Annulation demandée').length;
  const b = D.rdv.filter((r) => REGLES.reprogrammer(r, ctx)).length;
  if (!a && !b) return '';
  return `<div class="er wa">${a ? a + ' demande(s) d’annulation à traiter. ' : ''}${b ? b + ' rendez-vous annulé(s) par un médecin à reprogrammer.' : ''}</div>`;
}

function contenu() {
  const ctx = contexte(etat.user);
  const cols = colonnes(ctx);
  const ecrire = peutEcrire(PAGE, etat.user);
  const lignes = filtrer(cols, rdvVisibles(ctx), etat.q);
  // Le médecin ne crée pas de rendez-vous : il peut seulement annuler les siens
  return alertes(ctx) + barre({ q: etat.q, ecrire, nouveau: ctx.role !== 'med' }) +
    tableau({ cols, lignes, actions: ecrire ? (r) => boutons(r, ctx) : null });
}
const maj = () => rafraichir(PAGE, contenu());

// Mode API : on charge patients et rendez-vous, puis on redessine
function synchro() {
  if (!apiActive() || !peutVoir(PAGE, etat.user)) return;
  const attente = synchroniser(['patients', 'rdv']);
  maj(); // affiche « Chargement… » tout de suite
  attente.then((e) => { maj(); if (e) message(PAGE, e); });
}

export function renderRendezVousPage(user) {
  etat.user = user; etat.q = ''; etat.pre = {};
  setTimeout(synchro, 0);
  return coque(user, PAGE, 'Rendez-vous', enveloppe(PAGE, peutVoir(PAGE, user) ? contenu() : accesRefuse()));
}

const champsRdv = (ctx) => [
  { n: 'date', l: 'Date', t: 'datefr' },
  { n: 'heure', l: 'Heure (24 h)', t: 'heure' },
  { n: 'motif', l: 'Motif' },
  { n: 'pat', l: 'Patient', t: 'select', num: true, o: D.patient.map((p) => [p.id, nomPatient(p.id)]) },
  { n: 'med', l: 'Médecin', t: 'select', num: true, o: D.medecin.map((m) => [m.id, nomMedecin(m.id)]) }
].filter((f) => !(ctx.role === 'pat' && f.n === 'pat')); // le patient ne choisit pas le patient : c'est lui

function formulaire(id) {
  const ctx = contexte(etat.user);
  const r = id ? trouver('rdv', id) : null;
  ouvrir(PAGE, `<h2>${r ? 'Modifier' : 'Nouveau'} – Rendez-vous</h2>${champs(champsRdv(ctx), r || etat.pre)}` +
    `<button class="btn w" data-act="enregistrer" data-id="${id || 0}">Enregistrer</button>` +
    '<button class="btn s w" data-act="fermer">Annuler</button>');
}

async function sauver(zone, id) {
  const ctx = contexte(etat.user);
  const o = lireChamps(zone, champsRdv(ctx));
  if (!o) return;
  const ancien = id ? trouver('rdv', id) : null;
  try {
    verifierRdv({ ...o, id }, ancien); // date/heure passée, double réservation
    if (ancien && !REGLES.modifier(ancien, ctx)) throw Error('Modification non autorisée.');
    if (apiActive()) { // le serveur applique ses propres règles (422) et écrit le journal
      const bouton = zone.querySelector('[data-act="enregistrer"]');
      if (bouton) { bouton.disabled = true; bouton.textContent = 'Enregistrement…'; } // attente du serveur : évite aussi le double clic
      await ecrire.rdv(id, o, ctx, etat.pre.rep);
      await synchroniser(['rdv']);
    } else {
      if (ancien) modifierRdv(id, o); else creerRdv(o, ctx, etat.pre.rep);
      journaliser(ctx, (ancien ? 'Modification : ' : 'Création : ') + 'Rendez-vous');
    }
    } catch (e) {
    const b = zone.querySelector('[data-act="enregistrer"]'); // le bouton redevient utilisable pour corriger et réessayer
    if (b) { b.disabled = false; b.textContent = 'Enregistrer'; }
    return message(PAGE, e.message);
  }
  etat.pre = {};
  fermer(); maj();
}

// Fenêtre qui demande le motif (obligatoire) avant d'annuler
function demanderMotif(id, mode) {
  const r = trouver('rdv', id);
  ouvrir(PAGE, `<h2>${mode === 'demande' ? 'Demande d’annulation' : 'Annulation du rendez-vous'}</h2>` +
    `<p class="mu">${dt(r.date)} ${E(hFr(r.heure))} – ${E(nomPatient(r.pat))} avec ${E(nomMedecin(r.med))}</p>` +
    '<label>Motif (obligatoire)</label><input data-f="mot">' +
    `<button class="btn w" data-act="confirmer-annulation" data-id="${id}" data-mode="${mode}">Confirmer</button>` +
    '<button class="btn s w" data-act="fermer">Retour</button>');
}

function detail(id) {
  const r = rdvVisibles(contexte(etat.user)).find((x) => x.id === id);
  if (!r) return;
  ouvrir(PAGE, `<h2>Rendez-vous</h2>${kv(colonnes(contexte(etat.user)), r)}<button class="btn s w" data-act="fermer">Fermer</button>`);
}

enregistrer(PAGE, (act, el, zone) => {
  const ctx = contexte(etat.user);
  if (act === 'search') { etat.q = el.value; return maj(); }
  if (act === 'detail') return detail(+el.dataset.id);
  if (!peutEcrire(PAGE, etat.user)) return;
  if (act === 'nouveau') { if (ctx.role === 'med') return; etat.pre = {}; return formulaire(); }
  if (act === 'enregistrer') return sauver(zone, +el.dataset.id);
  const id = +el.dataset.id;
  const r = rdvVisibles(ctx).find((x) => x.id === id); // on n'agit que sur SES rendez-vous visibles
  if (!r) return;
  const nom = LIBELLES[act] ? act : null; // actions connues seulement
  if (act === 'confirmer-annulation') {
    const mode = el.dataset.mode;
    if (!REGLES[mode === 'demande' ? 'demander' : 'annuler'](r, ctx)) return;
    const champ = zone.querySelector('[data-f="mot"]');
    const motif = champ.value.trim();
    if (!motif) { champ.style.borderColor = 'var(--ba)'; return; }
    if (apiActive()) { el.disabled = true; el.textContent = 'Envoi…'; } // attente du serveur : évite le double clic
    return executer(
      () => ecrire.annuler(id, mode, motif),
      () => {
        annulerRdv(id, mode, motif, ctx);
        journaliser(ctx, (mode === 'demande' ? 'Demande d’annulation' : 'Annulation') + ` du rendez-vous n°${id} : ${motif}`);
      });
  }
  if (!nom || !REGLES[nom](r, ctx)) return;
  if (act === 'modifier') return formulaire(id);
  if (act === 'annuler') return demanderMotif(id, 'direct');
  if (act === 'demander') return demanderMotif(id, 'demande');
  if (act === 'reprogrammer') { etat.pre = { pat: r.pat, med: r.med, motif: r.motif, rep: r.id }; return formulaire(); }
  const local = { confirmer: () => confirmerRdv(id), valider: () => validerAnnulation(id, ctx), refuser: () => refuserAnnulation(id) };
  const serveur = { confirmer: () => ecrire.confirmer(id), valider: () => ecrire.valider(id), refuser: () => ecrire.refuser(id) };
  if (!local[act]) return;
  return executer(serveur[act], () => { local[act](); journaliser(ctx, LIBELLES[act] + ' : Rendez-vous'); });
});

// Exécute une action : sur le serveur en mode API, sinon dans les données de démonstration
async function executer(surServeur, enLocal) {
  try {
    if (apiActive()) { await surServeur(); await synchroniser(['rdv']); } else enLocal();
    } catch (e) {
    document.querySelectorAll('.ov [data-act="confirmer-annulation"]').forEach((x) => { x.disabled = false; x.textContent = 'Confirmer'; }); // on peut réessayer
    return message(PAGE, e.message);
  }
  fermer(); maj();
}