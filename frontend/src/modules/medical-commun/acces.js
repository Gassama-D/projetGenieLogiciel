// acces.js — qui est connecté ? et que peut-il faire ? (mêmes droits que la maquette)

const CLES = ['dg', 'admin', 'med', 'accueil', 'pharma', 'fin', 'pat'];

const LIBELLES = {
  dg: 'Directeur général', admin: 'Administrateur', med: 'Médecin',
  accueil: 'Personnel d’accueil', pharma: 'Responsable de pharmacie',
  fin: 'Personnel financier', pat: 'Patient'
};

// Autres écritures possibles du rôle (sans accents, en minuscules)
const ALIAS = {
  'directeur general': 'dg', 'directeur': 'dg', 'direction': 'dg',
  'administrateur': 'admin',
  'medecin': 'med', 'docteur': 'med',
  "personnel d'accueil": 'accueil', 'accueil': 'accueil', 'reception': 'accueil', 'receptionniste': 'accueil',
  'responsable de pharmacie': 'pharma', 'pharmacien': 'pharma', 'pharmacie': 'pharma',
  'personnel financier': 'fin', 'financier': 'fin', 'finance': 'fin',
  'patient': 'pat'
};

const normaliser = (t) => String(t || '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").trim();

function cleDepuis(valeur) {
  if (!valeur) return null;
  if (typeof valeur === 'object') {
    valeur = valeur.key ?? valeur.cle ?? valeur.code ?? valeur.libelle ?? valeur.nom ?? valeur.name;
  }
  const n = normaliser(valeur);
  return CLES.includes(n) ? n : (ALIAS[n] || null);
}

// Renvoie 'dg', 'admin', 'med', 'accueil', 'pharma', 'fin', 'pat' ou null.
// Si l'objet user de Salim a une autre forme, on modifie SEULEMENT cette fonction.
export function roleOf(user) {
  if (!user) return null;
  if (typeof user === 'string') return cleDepuis(user);
  return cleDepuis(user.role) || cleDepuis(Array.isArray(user.roles) ? user.roles[0] : null)
    || cleDepuis(user.roleKey) || cleDepuis(user.libelle_role);
}

// Identifiants du médecin / du patient connecté (1 par défaut pour la démonstration)
export const medOf = (u) => u?.med ?? u?.medecinId ?? u?.medecin_id ?? u?.id_medecin ?? 1;
export const patOf = (u) => u?.pat ?? u?.patientId ?? u?.patient_id ?? u?.id_patient ?? 1;

// Résumé de la personne connectée utilisé par toutes les pages
export function contexte(user) {
  return {
    role: roleOf(user), med: medOf(user), pat: patOf(user),
    login: user?.login ?? user?.username ?? user?.email ?? user?.name ?? 'utilisateur'
  };
}

// 'r' = consultation seule, 'w' = peut agir, absent = pas d'accès
export const DROITS = {
  'patients':      { dg: 'r', med: 'r', accueil: 'w' },
  'personnel':     { dg: 'r', admin: 'w' },
  'rendez-vous':   { dg: 'r', med: 'w', accueil: 'w', pat: 'w' },
  'consultations': { dg: 'r', med: 'w' },
  'ordonnances':   { med: 'w', pharma: 'r' }
};

export const PAGES = {
  'patients':      { titre: 'Patients', icone: '☺' },
  'personnel':     { titre: 'Personnel', icone: '⚕' },
  'rendez-vous':   { titre: 'Rendez-vous', icone: '◷' },
  'consultations': { titre: 'Consultations', icone: '✚' },
  'ordonnances':   { titre: 'Ordonnances', icone: '℞' }
};

export const droit = (page, user) => DROITS[page]?.[roleOf(user)] || null;
export const peutVoir = (page, user) => !!droit(page, user);
export const peutEcrire = (page, user) => droit(page, user) === 'w';
export const libelleRole = (cle) => LIBELLES[cle] || '';

// Pages médicales à afficher dans le menu pour cette personne (utile pour Salim)
export const pagesVisibles = (user) =>
  Object.keys(PAGES).filter((p) => peutVoir(p, user)).map((p) => ({ id: p, ...PAGES[p] }));
