// consultations.js — page « Consultations » (cahier 7.4)
import { contexte, peutVoir, peutEcrire } from '../medical-commun/acces.js';
import { coque, E, hFr, barre, tableau, filtrer, kv, enveloppe, accesRefuse, ouvrir, fermer, message, champs, lireChamps, enregistrer, rafraichir } from '../medical-commun/ui.js';
import { apiActive, ecrire, synchroniser } from '../../services/api-medical.js';
import { dt, trouver, nomPatient, nomMedecin, consultVisibles, rdvAConsulter, verifierConsultation, creerConsultation, journaliser } from '../../services/donnees-demo.js';

const PAGE = 'consultations';
const etat = { user: null, q: '' };

// Le Directeur général ne voit ni le motif ni le diagnostic (confidentialité)
const colonnes = (ctx) => [
  ['Date', (c) => dt(c.date)], ['Patient', (c) => E(nomPatient(c.pat))], ['Médecin', (c) => E(nomMedecin(c.med))],
  ['Motif', (c) => ctx.role === 'dg' ? '🔒 Confidentiel' : E(c.motif)],
  ['Diagnostic', (c) => ctx.role === 'dg' ? '🔒 Confidentiel' : E(c.diag)]
];

function contenu() {
  const ctx = contexte(etat.user);
  const cols = colonnes(ctx);
  const lignes = filtrer(cols, consultVisibles(ctx), etat.q);
  return barre({ q: etat.q, ecrire: peutEcrire(PAGE, etat.user) }) + tableau({ cols, lignes, actions: null });
}
const maj = () => rafraichir(PAGE, contenu());

// Mode API : on charge rendez-vous et consultations, puis on redessine
function synchro() {
  if (!apiActive() || !peutVoir(PAGE, etat.user)) return;
  const attente = synchroniser(['rdv', 'consultations']);
  maj(); // affiche « Chargement… » tout de suite
  attente.then((e) => { maj(); if (e) message(PAGE, e); });
}

export function renderConsultationsPage(user) {
  etat.user = user; etat.q = '';
  setTimeout(synchro, 0);
  return coque(user, PAGE, 'Consultations', enveloppe(PAGE, peutVoir(PAGE, user) ? contenu() : accesRefuse()));
}

// Une consultation se crée à partir d'un rendez-vous CONFIRMÉ
const champsConsultation = (ctx) => {
  const a = rdvAConsulter(ctx).map((r) => [r.id, `${dt(r.date)} ${hFr(r.heure)} – ${nomPatient(r.pat)}`]);
  return [
    { n: 'rdv', l: 'Rendez-vous confirmé à consulter', t: 'select', num: true, o: a.length ? a : [[0, 'Aucun rendez-vous confirmé']] },
    { n: 'motif', l: 'Motif' },
    { n: 'obs', l: 'Observations' }, { n: 'diag', l: 'Diagnostic' }
  ];
};

function formulaire() {
  ouvrir(PAGE, `<h2>Nouveau – Consultations</h2>${champs(champsConsultation(contexte(etat.user)))}` +
    '<p class="mu">La date de la consultation est celle du rendez-vous choisi : elle est mise automatiquement.</p>' +
    '<button class="btn w" data-act="enregistrer">Enregistrer</button><button class="btn s w" data-act="fermer">Annuler</button>');
}

function detail(id) {
  const ctx = contexte(etat.user);
  const c = consultVisibles(ctx).find((x) => x.id === id);
  if (!c) return;
  const obs = ctx.role === 'med' ? `<p><b>Observations :</b> ${E(c.obs)}</p>` : ''; // observations : médecin seulement
  ouvrir(PAGE, `<h2>Consultations</h2>${kv(colonnes(ctx), c)}${obs}<button class="btn s w" data-act="fermer">Fermer</button>`);
}

async function sauver(zone) {
  const ctx = contexte(etat.user);
  const o = lireChamps(zone, champsConsultation(ctx));
  if (!o) return;
  try {
    o.date = verifierConsultation(o).date; // le rendez-vous doit avoir eu lieu ; la date est celle du rendez-vous (jamais saisie à la main)
    if (apiActive()) { // la date est mise par le serveur ; le rendez-vous passe à « Réalisé »
      const bouton = zone.querySelector('[data-act="enregistrer"]');
      if (bouton) { bouton.disabled = true; bouton.textContent = 'Enregistrement…'; } // attente du serveur : évite aussi le double clic
      await ecrire.consultation(o);
      await synchroniser(['rdv', 'consultations']);
    } else {
      creerConsultation(o);
      journaliser(ctx, 'Création : Consultations');
    }
  } catch (e) {
    const b = zone.querySelector('[data-act="enregistrer"]'); // le bouton redevient utilisable pour corriger et réessayer
    if (b) { b.disabled = false; b.textContent = 'Enregistrer'; }
    return message(PAGE, e.message);
  }
  fermer(); maj();
}

enregistrer(PAGE, (act, el, zone) => {
  if (act === 'search') { etat.q = el.value; return maj(); }
  if (act === 'detail') return detail(+el.dataset.id);
  if (!peutEcrire(PAGE, etat.user)) return; // sécurité : seul le médecin peut créer
  if (act === 'nouveau') return formulaire();
  if (act === 'enregistrer') return sauver(zone);
});