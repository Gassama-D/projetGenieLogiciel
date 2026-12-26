// personnel.js — page « Personnel » : médecins et services (cahier 7.3)
import { contexte, peutVoir, peutEcrire } from '../medical-commun/acces.js';
import { coque, E, bouton, barre, onglets, tableau, filtrer, kv, enveloppe, accesRefuse, ouvrir, fermer, champs, lireChamps, enregistrer, rafraichir } from '../medical-commun/ui.js';
import { bandeauApi } from '../../services/api-medical.js';
import { D, dt, trouver, nomMedecin, creerMedecin, modifierMedecin, creerService, journaliser } from '../../services/donnees-demo.js';

const PAGE = 'personnel';
const etat = { user: null, q: '', tab: 0 };

const COLS_MED = [
  ['Matricule', (m) => E(m.mat)], ['Nom', (m) => E(nomMedecin(m.id))], ['Spécialité', (m) => E(m.spe)],
  ['Services', (m) => E(m.sv.map((s) => trouver('service', s).nom).join(', '))],
  ['Téléphone', (m) => E(m.tel)], ['Email', (m) => E(m.email)], ['Embauche', (m) => dt(m.emb)]
];
const COLS_SERV = [
  ['Nom', (s) => E(s.nom)], ['Description', (s) => E(s.desc)],
  ['Médecins affectés', (s) => E(D.medecin.filter((m) => m.sv.includes(s.id)).map((m) => nomMedecin(m.id)).join(', ') || '—')]
];
const CHAMPS_MED = () => [
  { n: 'nom', l: 'Nom' }, { n: 'prenom', l: 'Prénom' },
  { n: 'sexe', l: 'Sexe', t: 'select', o: [['F', 'Féminin'], ['M', 'Masculin']] },
  { n: 'tel', l: 'Téléphone' }, { n: 'adr', l: 'Adresse' }, { n: 'email', l: 'Email', t: 'email' },
  { n: 'spe', l: 'Spécialité' }, { n: 'emb', l: 'Date d’embauche', t: 'date' },
  { n: 'sv', l: 'Service d’affectation', t: 'select', num: true, o: D.service.map((s) => [s.id, s.nom]) }
];
const CHAMPS_SERV = [{ n: 'nom', l: 'Nom du service' }, { n: 'desc', l: 'Description' }];

function contenu() {
  const ecrire = peutEcrire(PAGE, etat.user);
  const med = etat.tab === 0;
  const cols = med ? COLS_MED : COLS_SERV;
  const lignes = filtrer(cols, med ? D.medecin : D.service, etat.q);
  return bandeauApi() + onglets(['Médecins', 'Services'], etat.tab) + barre({ q: etat.q, ecrire }) +
    tableau({
      cols,
      lignes,
      tableClass: med ? 'personnel-table' : 'services-table',
      rowClickable: !med,
      actions: ecrire && med ? (m) => bouton('Modifier', 'modifier', m.id) : null,
    });
}
const maj = () => rafraichir(PAGE, contenu());

export function renderPersonnelPage(user) {
  etat.user = user; etat.q = ''; etat.tab = 0;
  return coque(user, PAGE, 'Personnel', enveloppe(PAGE, peutVoir(PAGE, user) ? contenu() : accesRefuse()));
}

function detail(id) {
  const med = etat.tab === 0;
  const ligne = trouver(med ? 'medecin' : 'service', id);
  ouvrir(PAGE, `<h2>${med ? 'Médecins' : 'Services'}</h2>${kv(med ? COLS_MED : COLS_SERV, ligne)}` +
    '<button class="btn s w" data-act="fermer">Fermer</button>');
}

function formulaire(id) {
  const med = etat.tab === 0;
  const ligne = id ? trouver('medecin', id) : null;
  const valeurs = ligne ? { ...ligne, sv: ligne.sv[0] } : {};
  ouvrir(PAGE, `<h2>${ligne ? 'Modifier' : 'Nouveau'} – ${med ? 'Médecins' : 'Services'}</h2>` +
    champs(med ? CHAMPS_MED() : CHAMPS_SERV, valeurs) +
    `<button class="btn w" data-act="enregistrer" data-id="${id || 0}">Enregistrer</button>` +
    '<button class="btn s w" data-act="fermer">Annuler</button>');
}

function sauver(zone, id) {
  const med = etat.tab === 0;
  const o = lireChamps(zone, med ? CHAMPS_MED() : CHAMPS_SERV);
  if (!o) return;
  if (med) { id ? modifierMedecin(id, o) : creerMedecin(o); } else creerService(o);
  journaliser(contexte(etat.user), (id ? 'Modification : ' : 'Création : ') + (med ? 'Médecins' : 'Services'));
  fermer(); maj();
}

enregistrer(PAGE, (act, el, zone) => {
  if (act === 'search') { etat.q = el.value; return maj(); }
  if (act === 'onglet') { etat.tab = +el.dataset.tab; etat.q = ''; return maj(); }
  if (act === 'detail') return detail(+el.dataset.id);
  if (!peutEcrire(PAGE, etat.user)) return; // sécurité : seul l'administrateur peut agir
  if (act === 'nouveau') return formulaire();
  if (act === 'modifier') return formulaire(+el.dataset.id);
  if (act === 'enregistrer') return sauver(zone, +el.dataset.id);
});
