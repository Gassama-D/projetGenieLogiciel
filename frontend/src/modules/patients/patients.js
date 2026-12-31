// patients.js — page « Patients » (cahier 7.2)
import { contexte, peutVoir, peutEcrire } from '../medical-commun/acces.js';
import { coque, E, bouton, barre, tableau, filtrer, kv, kvPaires, enveloppe, accesRefuse, ouvrir, fermer, message, champs, lireChamps, enregistrer, rafraichir } from '../medical-commun/ui.js';
import { apiActive, ecrire, synchroniser } from '../../services/api-medical.js';
import { D, dt, trouver, dossierDe, consultationsDe, creerPatient, modifierPatient, journaliser } from '../../services/donnees-demo.js';

const PAGE = 'patients';
const etat = { user: null, q: '' };

const COLS = [
  ['Code', (p) => E(p.code)], ['Nom', (p) => E(p.nom)], ['Prénom', (p) => E(p.prenom)],
  ['Sexe', (p) => E(p.sexe)], ['Naissance', (p) => dt(p.dn)], ['Téléphone', (p) => E(p.tel)], ['Adresse', (p) => E(p.adr)]
];
const GROUPES = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => [g, g]);
const CHAMPS = [
  { n: 'nom', l: 'Nom' }, { n: 'prenom', l: 'Prénom' }, { n: 'dn', l: 'Date de naissance', t: 'datefr', passe: true },
  { n: 'sexe', l: 'Sexe', t: 'select', o: [['F', 'Féminin'], ['M', 'Masculin']] },
  { n: 'tel', l: 'Téléphone' }, { n: 'adr', l: 'Adresse' },
  { n: 'gs', l: 'Groupe sanguin', t: 'select', o: GROUPES }
];

// Contenu de la page selon la personne connectée
function contenu() {
  const ecrire = peutEcrire(PAGE, etat.user); // true = bouton « + Nouveau », sinon « Consultation seule »
  const lignes = filtrer(COLS, D.patient, etat.q);
  return barre({ q: etat.q, ecrire }) +
    tableau({ cols: COLS, lignes, actions: ecrire ? (p) => bouton('Modifier', 'modifier', p.id) : null });
}
const maj = () => rafraichir(PAGE, contenu());

// Mode API : on charge les patients (et les consultations pour le dossier médical) puis on redessine
function synchro() {
  if (!apiActive() || !peutVoir(PAGE, etat.user)) return;
  const attente = synchroniser(['patients', 'consultations']);
  maj(); // affiche « Chargement… » tout de suite
  attente.then((e) => { maj(); if (e) message(PAGE, e); });
}

export function renderPatientsPage(user) {
  etat.user = user; etat.q = '';
  setTimeout(synchro, 0);
  return coque(user, PAGE, 'Patients', enveloppe(PAGE, peutVoir(PAGE, user) ? contenu() : accesRefuse()));
}

function detail(id) {
  const p = trouver('patient', id);
  let x = kv(COLS, p);
  if (contexte(etat.user).role === 'med') { // dossier médical : réservé aux médecins
    const d = dossierDe(id);
    const hist = consultationsDe(id).map((c) => `<p>${dt(c.date)} – ${E(c.motif)} : <b>${E(c.diag)}</b></p>`).join('');
    x += `<h3>Dossier médical</h3>${kvPaires([['Ouverture', dt(d.date)], ['Groupe sanguin', E(d.gs)]])}` +
      `<h3>Historique des consultations</h3>${hist || '<p class="mu">Aucune consultation.</p>'}`;
  } else {
    x += '<p class="mu">Le dossier médical est réservé aux utilisateurs autorisés.</p>';
  }
  ouvrir(PAGE, `<h2>Patients</h2>${x}<button class="btn s w" data-act="fermer">Fermer</button>`);
}

function formulaire(id) {
  const p = id ? trouver('patient', id) : null;
  const valeurs = p ? { ...p, gs: dossierDe(id).gs } : {};
  ouvrir(PAGE, `<h2>${p ? 'Modifier' : 'Nouveau'} – Patients</h2>${champs(CHAMPS, valeurs)}` +
    `<button class="btn w" data-act="enregistrer" data-id="${id || 0}">Enregistrer</button>` +
    '<button class="btn s w" data-act="fermer">Annuler</button>');
}

async function sauver(zone, id) {
  const o = lireChamps(zone, CHAMPS);
  if (!o) return;
  try {
    if (apiActive()) { // le serveur écrit aussi le journal
      const bouton = zone.querySelector('[data-act="enregistrer"]');
      if (bouton) { bouton.disabled = true; bouton.textContent = 'Enregistrement…'; } // attente du serveur : évite aussi le double clic
      await ecrire.patient(id, o);
      await synchroniser(['patients']);
    } else {
      id ? modifierPatient(id, o) : creerPatient(o);
      journaliser(contexte(etat.user), (id ? 'Modification : ' : 'Création : ') + 'Patients');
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
  if (!peutEcrire(PAGE, etat.user)) return; // sécurité : seul l'accueil peut agir
  if (act === 'nouveau') return formulaire();
  if (act === 'modifier') return formulaire(+el.dataset.id);
  if (act === 'enregistrer') return sauver(zone, +el.dataset.id);
});