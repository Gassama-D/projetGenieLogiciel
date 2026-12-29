// api-medical.js — branche les pages médicales sur l'API de Mohamed (http://localhost:3000/api)
//
// MODE DÉMO (par défaut) : rien ne change, les pages utilisent donnees-demo.js.
// MODE API : dans la console du navigateur (F12) tape :
//     localStorage.setItem('clinicApi', '1')     puis recharge la page
// Pour revenir à la démo :
//     localStorage.removeItem('clinicApi')
// Autre adresse de serveur :
//     localStorage.setItem('clinicApiUrl', 'http://localhost:4000/api')
//
// Rôle de ce fichier : parler au serveur, puis ranger les réponses dans D (donnees-demo.js)
// avec les mêmes noms que la démo (dn, tel, pat, med…). Les pages n'ont donc pas à changer
// leur façon d'afficher.
import { D } from './donnees-demo.js';

const lireStockage = (stock, cle) => { try { return globalThis[stock]?.getItem(cle) ?? null; } catch { return null; } };
export const apiActive = () => lireStockage('localStorage', 'clinicApi') === '1';
// Le fichier runtime-config.js permet de pointer le frontend Netlify vers une
// API de test sans exposer cette information dans les modules métier.
const base = () => lireStockage('localStorage', 'clinicApiUrl')
  || globalThis.__CLINIC_API_URL__
  || 'http://localhost:3000/api';

// Jeton de connexion : clinicToken, ou token / accessToken / jwt dans l'utilisateur connecté
const CLES_JETON = ['clinicToken', 'token', 'authToken', 'accessToken', 'jwt'];
const CLES_UTILISATEUR = ['clinicUser', 'clinicSession', 'session', 'user'];
export function jeton() {
  for (const stock of ['sessionStorage', 'localStorage']) {
    for (const cle of CLES_JETON) {
      const v = lireStockage(stock, cle);
      if (v) return v.replace(/^"|"$/g, '');
    }
    for (const cle of CLES_UTILISATEUR) {
      try {
        const u = JSON.parse(lireStockage(stock, cle) || 'null');
        const t = u?.token ?? u?.accessToken ?? u?.jwt ?? u?.session?.token;
        if (t) return t;
      } catch { /* valeur qui n'est pas du JSON */ }
    }
  }
  return null;
}

// Bandeau affiché sur les pages pas encore reliées au serveur (seulement en mode API)
export const bandeauApi = () => apiActive()
  ? '<div class="er wa">Cette page n’est pas encore reliée au serveur : les données affichées peuvent être vides ou incomplètes.</div>' : '';


/* ---------- Une requête HTTP ---------- */
export async function requete(methode, chemin, corps) {
  const entetes = { Accept: 'application/json' };
  if (corps !== undefined) entetes['Content-Type'] = 'application/json';
  const t = jeton();
  if (t) entetes.Authorization = `Bearer ${t}`;
  let rep;
  try {
    rep = await fetch(base() + chemin, { method: methode, headers: entetes, body: corps !== undefined ? JSON.stringify(corps) : undefined });
  } catch {
    throw Error('Le serveur ne répond pas. Vérifiez qu’il est lancé (http://localhost:3000).');
  }
  let data = null;
  try { data = await rep.json(); } catch { /* réponse vide */ }
  if (!rep.ok) {
    const det = Array.isArray(data?.details)
      ? ' ' + data.details.map((d) => (typeof d === 'string' ? d : d?.message ?? JSON.stringify(d))).join(' ') : '';
    throw Error((data?.message ?? data?.error ?? `Erreur ${rep.status}`) + det);
  }
  return data;
}

/* ---------- Lire une liste (plusieurs pages si besoin) ---------- */
const CLES_LISTE = ['donnees', 'data', 'items', 'resultats', 'rows', 'medecins', 'personnel', 'services', 'patients', 'rendez_vous', 'rendezVous', 'consultations', 'ordonnances', 'produits'];
export function extraire(r) {
  if (Array.isArray(r)) return r;
  if (!r || typeof r !== 'object') return [];
  for (const cle of CLES_LISTE) if (Array.isArray(r[cle])) return r[cle];
  return Object.values(r).find(Array.isArray) ?? [];
}
async function toutes(chemin) {
  const vus = new Map();
  for (let page = 1; page <= 20; page++) {
    const l = extraire(await requete('GET', `${chemin}${chemin.includes('?') ? '&' : '?'}page=${page}&limite=100`));
    l.forEach((x) => vus.set(x.id, x));
    if (l.length < 100) break;
  }
  return [...vus.values()];
}
const un = (r) => (r && !Array.isArray(r) ? (r.donnees ?? r.data ?? r) : r);

/* ---------- Traduction serveur -> pages (snake_case, champs à plat) ---------- */
const jour = (v) => (v ? String(v).slice(0, 10) : '');
const heure = (v) => (v ? String(v).slice(0, 5) : '');
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/_/g, ' ').toLowerCase().trim();
const STATUTS = { demande: 'Demandé', confirme: 'Confirmé', annule: 'Annulé', realise: 'Réalisé', 'annulation demandee': 'Annulation demandée' };
export const statut = (s) => STATUTS[norm(s)] || s || '';

export const depuisPatient = (x) => ({
  id: x.id, code: x.code ?? x.identifiant ?? x.code_patient ?? '', nom: x.nom ?? '', prenom: x.prenom ?? '',
  dn: jour(x.date_naissance), sexe: x.sexe ?? '', tel: x.telephone ?? '', adr: x.adresse ?? '', gs: x.groupe_sanguin ?? ''
});
export const versPatient = (o) => ({
  nom: o.nom, prenom: o.prenom, date_naissance: o.dn || null, sexe: o.sexe || null,
  telephone: o.tel || null, adresse: o.adr || null, groupe_sanguin: o.gs || null
});
export const depuisRdv = (x) => {
  const mot = x.motif_annulation ?? null;
  return {
    id: x.id, date: jour(x.date_rendez_vous ?? x.date), heure: heure(x.heure), motif: x.motif ?? '',
    statut: statut(x.statut), pat: x.patient_id ?? x.pat, med: x.medecin_id ?? x.med,
    ...((x.rendez_vous_remplace_id ?? x.rep) ? { rep: x.rendez_vous_remplace_id ?? x.rep } : {}), // ce rendez-vous remplace un autre
    ann: mot ? { mot, par: x.annule_par ?? '', role: x.annule_par_role ?? x.role_annulation ?? '', quand: x.date_annulation ?? '' } : null
  };
};
export const depuisConsultation = (x) => ({
  id: x.id, date: jour(x.date_consultation ?? x.date ?? x.created_at), motif: x.motif ?? '',
  obs: x.observations ?? '', diag: x.diagnostic ?? '', rdv: x.rendez_vous_id ?? x.rdv,
  pat: x.patient_id ?? x.pat, med: x.medecin_id ?? x.med
});
// Ordonnance : la LISTE du serveur ne contient pas les lignes (elles viennent de GET /ordonnances/:id)
export const depuisLigne = (x) => ({ prod: x.produit_id ?? x.prod, qte: Number(x.quantite ?? x.qte) || 0, duree: x.duree ?? '—', des: x.designation ?? '' });
export const depuisOrdonnance = (x) => ({
  id: x.id, date: jour(x.date_ordonnance ?? x.date), cons: x.consultation_id ?? x.cons,
  lignes: Array.isArray(x.lignes) ? x.lignes.map(depuisLigne) : [], detailCharge: Array.isArray(x.lignes),
  ...(x.delivree !== undefined ? { delivree: Boolean(x.delivree) } : {}) // le serveur renvoie 1 ou 0
});
// Produit : le stock disponible vient du serveur (nom du champ selon la route /produits) ; null si on ne le connaît pas
const CHAMPS_STOCK = ['quantite_disponible', 'stock_disponible', 'quantite_totale', 'stock', 'quantite'];
export const depuisProduit = (x) => {
  const champ = CHAMPS_STOCK.find((c) => x[c] !== undefined && x[c] !== null);
  return { id: x.id, des: x.nom ?? x.designation ?? '', cat: x.categorie ?? '', alerte: x.seuil_alerte ?? 0, stock: champ ? Number(x[champ]) : null };
};
export const depuisMedecin = (x) => ({
  id: x.id, mat: x.matricule ?? '', nom: x.nom ?? x.nom_complet ?? '', prenom: x.prenom ?? '', sexe: x.sexe ?? '',
  tel: x.telephone ?? '', adr: x.adresse ?? '', email: x.email ?? '', fonction: 'Médecin',
  emb: jour(x.date_embauche), spe: x.specialite ?? '', sv: Array.isArray(x.services) ? x.services.map((service) => Number(service.id)) : []
});

/* ---------- Remplir D avec ce que le serveur renvoie ---------- */
let demoVidee = false;
function viderDemo() { // en mode API, on retire les données de démonstration (une seule fois)
  if (demoVidee) return;
  demoVidee = true;
  ['patient', 'dossier', 'rdv', 'consult', 'ordo', 'medecin', 'produit', 'lot', 'mvt'].forEach((t) => { D[t].length = 0; });
}
const remplacer = (table, lignes) => { D[table].length = 0; D[table].push(...lignes); };
// Un patient ou un médecin connu seulement par les champs à plat d'un rendez-vous / d'une consultation
function deduire(lignes) {
  for (const x of lignes) {
    const pid = x.patient_id ?? x.pat;
    if (pid && !D.patient.some((p) => p.id == pid) && x.patient_nom !== undefined) {
      D.patient.push({ id: pid, code: x.patient_identifiant ?? '', nom: x.patient_nom ?? '', prenom: x.patient_prenom ?? '', dn: '', sexe: '', tel: '', adr: '', gs: '' });
    }
    const mid = x.medecin_id ?? x.med;
    if (mid && !D.medecin.some((m) => m.id == mid) && x.medecin_nom !== undefined) {
      D.medecin.push({ id: mid, mat: '', nom: x.medecin_nom ?? '', prenom: x.medecin_prenom ?? '', sv: [] });
    }
  }
}

// 1) RECUPERER : demande la liste au serveur   2) APPLIQUER : range la réponse dans D
const RECUPERER = {
  // GET /api/medecins (Sory) renvoie { medecins: [ { id, matricule, nom_complet, specialite, services } ] }, sans pagination
  medecins: async () => extraire(await requete('GET', '/medecins')),
  personnel: async () => await requete('GET', '/personnel'),
  patients: () => toutes('/patients'),
  rdv: () => toutes('/rendez-vous'),
  consultations: () => toutes('/consultations'),
  ordonnances: () => toutes('/ordonnances'),
  produits: async () => extraire(await requete('GET', '/produits'))
};
const APPLIQUER = {
  medecins: (l) => remplacer('medecin', l.map(depuisMedecin)),
  personnel: (resultat) => {
    remplacer('service', (resultat.services || []).map((service) => ({ id: service.id, nom: service.nom, desc: service.description || '' })));
    remplacer('medecin', (resultat.personnel || []).map(depuisMedecin));
    medecinsPrets = true;
  },
  patients: (l) => {
    remplacer('patient', l.map(depuisPatient));
    remplacer('dossier', l.map((x) => ({ id: x.id, pat: x.id, date: jour(x.date_ouverture ?? x.date_creation ?? x.created_at), gs: x.groupe_sanguin ?? '' })));
  },
  rdv: (l) => { remplacer('rdv', l.map(depuisRdv)); deduire(l); },
  consultations: (l) => { remplacer('consult', l.map(depuisConsultation)); deduire(l); },
  ordonnances: (l) => {
    remplacer('ordo', l.map(depuisOrdonnance)); deduire(l);
    // le pharmacien n'a pas accès aux consultations : on en déduit une fiche minimale (sans diagnostic) pour afficher patient et prescripteur
    for (const x of l) {
      if (x.consultation_id && !D.consult.some((c) => c.id == x.consultation_id)) {
        D.consult.push({ id: x.consultation_id, date: jour(x.date_ordonnance), motif: '', obs: '', diag: '', rdv: null, pat: x.patient_id, med: x.medecin_id });
      }
    }
  },
  produits: (l) => {
    const produits = l.map(depuisProduit);
    remplacer('produit', produits);
    // un lot fictif par produit, juste pour que la page puisse afficher le stock disponible
    remplacer('lot', produits.filter((p) => p.stock !== null).map((p) => ({ id: p.id, prod: p.id, per: '2999-12-31', qte: p.stock })));
  }
};
const CHARGEURS = Object.fromEntries(Object.keys(RECUPERER).map((nom) => [nom, async () => APPLIQUER[nom](await RECUPERER[nom]())]));

// Les lignes d'une ordonnance (GET /ordonnances/:id), rangées dans D.ordo
export async function chargerOrdonnance(id) {
  const x = un(await requete('GET', `/ordonnances/${id}`));
  const o = D.ordo.find((r) => r.id == id);
  if (o && x) {
    const m = depuisOrdonnance(x);
    o.lignes = m.lignes; o.detailCharge = true;
    if (m.delivree !== undefined) o.delivree = m.delivree;
  }
  return o;
}

// Les pages affichent « Chargement… » tant qu'une synchronisation est en cours
let enCours = 0;
export const chargementEnCours = () => enCours > 0;
let medecinsPrets = false; // la liste des médecins change rarement : on ne la redemande pas à chaque fois

// liste = ['patients', 'rdv', 'consultations'] ; renvoie un texte d'erreur, ou null si tout va bien
// Les demandes partent TOUTES EN MÊME TEMPS (un seul aller-retour d'attente au lieu de trois).
export async function synchroniser(liste) {
  viderDemo();
  enCours++;
  try {
    const noms = [...(medecinsPrets ? [] : ['medecins']), ...liste];
    const recus = await Promise.all(noms.map((nom) => RECUPERER[nom]().then((l) => ({ nom, l }), (e) => ({ nom, e }))));
    const erreurs = [];
    for (const { nom, l, e } of recus) { // on range dans le même ordre qu'avant
      if (e) { if (nom !== 'medecins') erreurs.push(e.message); continue; }
      APPLIQUER[nom](l);
      if (nom === 'medecins') medecinsPrets = true;
    }
    return erreurs.length && erreurs.length >= liste.length ? erreurs[0] : null;
  } finally { enCours--; }
}

/* ---------- Écrire sur le serveur ---------- */
export const ecrire = {
  async patient(id, o) {
    return id ? requete('PUT', `/patients/${id}`, versPatient(o)) : requete('POST', '/patients', versPatient(o));
  },
  async rdv(id, o, ctx, rep) {
    const corps = { medecin_id: o.med, date_rendez_vous: o.date, heure: o.heure, motif: o.motif };
    if (rep && !id) corps.rendez_vous_remplace_id = rep; // reprogrammation d'un rendez-vous annulé par un médecin
    if (id) return requete('PUT', `/rendez-vous/${id}`, corps);
    corps.patient_id = ctx.role === 'pat' ? ctx.pat : o.pat;
    const cree = un(await requete('POST', '/rendez-vous', corps));
    if (ctx.role !== 'accueil') return cree; // la réception confirme tout de suite, comme dans la maquette
    let nid = cree?.id ?? cree?.insertId;
    if (!nid) { // le serveur n'a pas renvoyé l'identifiant : on le retrouve dans la liste
      await CHARGEURS.rdv();
      nid = D.rdv.find((r) => r.pat == corps.patient_id && r.med == corps.medecin_id && r.date === corps.date_rendez_vous
        && r.heure === corps.heure && r.statut === 'Demandé')?.id;
    }
    if (nid) await requete('PATCH', `/rendez-vous/${nid}/confirmer`);
    return cree;
  },
  confirmer: (id) => requete('PATCH', `/rendez-vous/${id}/confirmer`),
  async annuler(id, mode, motif) {
    if (mode === 'demande') return requete('POST', `/rendez-vous/${id}/demande-annulation`, { motif }); // patient : rendez-vous confirmé
    return requete('PATCH', `/rendez-vous/${id}/annuler`, { motif_annulation: motif });
  },
  valider: (id) => requete('POST', `/rendez-vous/${id}/valider-annulation`),
  refuser: (id, motif) => requete('POST', `/rendez-vous/${id}/refuser-annulation`, motif ? { motif } : {}),
  // Ordonnance : au moins une ligne, 50 au plus ; quantité entière de 1 à 1000 (règles du serveur)
  async ordonnance(o) {
    const lignes = [{ produit_id: o.prod, quantite: Number(o.qte), duree: o.duree || null }];
    if (o.prod2) lignes.push({ produit_id: o.prod2, quantite: Number(o.qte2) || 1, duree: o.duree2 || null });
    return requete('POST', '/ordonnances', { consultation_id: o.cons, lignes });
  },
  // Délivrance : le serveur fait lui-même toutes les sorties de stock, en une seule opération « tout ou rien »
  delivrer: (id) => requete('POST', `/ordonnances/${id}/delivrer`),
  // la date de la consultation est mise par le serveur : on ne l'envoie pas
  consultation: (o) => requete('POST', '/consultations', {
    rendez_vous_id: o.rdv, motif: o.motif, observations: o.obs, diagnostic: o.diag
  })
};
