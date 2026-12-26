// donnees-demo.js — données de démonstration + règles métier (copiées de la maquette)
// En attendant le backend : toutes les pages médicales lisent et écrivent ici.
// Quand l'API sera prête, on remplacera le contenu de ces fonctions par des appels fetch.
import { libelleRole } from '../modules/medical-commun/acces.js';

export const D = {
  service: [
    { id: 1, nom: 'Médecine générale', desc: 'Consultations générales' },
    { id: 2, nom: 'Pédiatrie', desc: 'Soins des enfants' },
    { id: 3, nom: 'Maternité', desc: 'Suivi des grossesses' }
  ],
  medecin: [
    { id: 1, mat: 'MED-001', nom: 'Condé', prenom: 'Mohamed', sexe: 'M', tel: '622 11 22 33', adr: 'Mamou', email: 'mohamed.conde@gmail.com', fonction: 'Médecin', emb: '2022-03-01', spe: 'Généraliste', sv: [1, 2] },
    { id: 2, mat: 'MED-002', nom: 'Sylla', prenom: 'Fanta', sexe: 'F', tel: '628 44 55 66', adr: 'Mamou', email: 'fanta.sylla@gmail.com', fonction: 'Médecin', emb: '2023-09-15', spe: 'Pédiatre', sv: [2] },
    { id: 3, mat: 'MED-003', nom: 'Keita', prenom: 'Sékou', sexe: 'M', tel: '664 77 88 99', adr: 'Mamou', email: 'sekou.keita@gmail.com', fonction: 'Médecin', emb: '2024-01-10', spe: 'Gynécologue', sv: [3, 1] }
  ],
  patient: [
    { id: 1, code: 'P-0001', nom: 'Diallo', prenom: 'Mariama', dn: '1994-03-12', sexe: 'F', tel: '622 10 20 30', adr: 'Mamou' },
    { id: 2, code: 'P-0002', nom: 'Barry', prenom: 'Ibrahima', dn: '1988-07-02', sexe: 'M', tel: '664 45 11 22', adr: 'Mamou' },
    { id: 3, code: 'P-0003', nom: 'Camara', prenom: 'Fatoumata', dn: '2001-11-25', sexe: 'F', tel: '621 33 44 55', adr: 'Mamou' },
    { id: 4, code: 'P-0004', nom: 'Sow', prenom: 'Mamadou', dn: '1975-05-30', sexe: 'M', tel: '666 90 80 70', adr: 'Mamou' }
  ],
  dossier: [
    { id: 1, pat: 1, date: '2026-01-10', gs: 'O+' }, { id: 2, pat: 2, date: '2026-02-04', gs: 'A+' },
    { id: 3, pat: 3, date: '2026-06-18', gs: 'B+' }, { id: 4, pat: 4, date: '2026-09-02', gs: 'O-' }
  ],
  rdv: [
    { id: 1, date: '2026-12-14', heure: '09:00', motif: 'Fièvre persistante', statut: 'Réalisé', pat: 1, med: 1 },
    { id: 2, date: '2026-12-16', heure: '10:30', motif: 'Contrôle', statut: 'Réalisé', pat: 2, med: 1 },
    { id: 3, date: '2026-12-21', heure: '08:30', motif: 'Suivi', statut: 'Confirmé', pat: 3, med: 3 },
    { id: 4, date: '2026-12-22', heure: '11:00', motif: 'Maux de tête', statut: 'Confirmé', pat: 1, med: 1 },
    { id: 5, date: '2026-12-23', heure: '15:00', motif: 'Renouvellement', statut: 'Demandé', pat: 1, med: 1 }
  ],
  consult: [
    { id: 1, date: '2026-12-14', motif: 'Fièvre persistante', obs: 'Température 39°C', diag: 'Paludisme', rdv: 1, pat: 1, med: 1 },
    { id: 2, date: '2026-12-16', motif: 'Contrôle', obs: 'Tension normale', diag: 'RAS', rdv: 2, pat: 2, med: 1 }
  ],
  ordo: [
    { id: 1, date: '2026-12-14', cons: 1, lignes: [{ prod: 1, duree: '3 jours', qte: 9 }, { prod: 2, duree: '5 jours', qte: 10 }] }
  ],
  produit: [
    { id: 1, des: 'Artéméther/Luméfantrine', cat: 'Antipaludique', pau: 12000, pvu: 18000, alerte: 20 },
    { id: 2, des: 'Paracétamol 500 mg', cat: 'Antalgique', pau: 1500, pvu: 2500, alerte: 50 },
    { id: 3, des: 'Amoxicilline 500 mg', cat: 'Antibiotique', pau: 3000, pvu: 5000, alerte: 30 }
  ],
  lot: [
    { id: 1, prod: 1, per: '2027-08-31', qte: 40 }, { id: 2, prod: 2, per: '2027-02-15', qte: 35 },
    { id: 3, prod: 3, per: '2027-03-10', qte: 80 }
  ],
  mvt: [
    { id: 1, lot: 1, type: 'Entrée', qte: 50, date: '2026-12-01', motif: 'Réception de commande' },
    { id: 2, lot: 1, type: 'Sortie', qte: 10, date: '2026-12-14', motif: 'Vente' },
    { id: 3, lot: 2, type: 'Entrée', qte: 40, date: '2026-12-02', motif: 'Réception de commande' }
  ],
  journal: [
    { id: 1, date: '2026-12-17 08:00', user: 'dr.conde', role: 'Médecin', action: 'Connexion' }
  ]
};

/* ---------- Petits outils ---------- */
const deux = (n) => String(n).padStart(2, '0');
export const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`; };
export const heureMaintenant = () => { const d = new Date(); return `${deux(d.getHours())}:${deux(d.getMinutes())}`; };
export const dt = (d) => String(d).split('-').reverse().join('/');
export const nx = (table) => Math.max(0, ...D[table].map((r) => r.id)) + 1;
export const trouver = (table, id) => D[table].find((r) => r.id == id);
export const nomPatient = (id) => { const p = trouver('patient', id); return p ? `${p.prenom} ${p.nom}` : '—'; };
// Le serveur écrit déjà « Dr Aliou Diallo » : on n'ajoute « Dr » que s'il manque
export const nomMedecin = (id) => {
  const m = trouver('medecin', id);
  if (!m) return '—';
  const nom = [m.prenom, m.nom].filter(Boolean).join(' ');
  return /^(dr|docteur)\b\.?\s/i.test(nom) ? nom : `Dr ${nom}`;
};
export const nomProduit = (id) => { const p = trouver('produit', id); return p ? p.des : '—'; };

// Écrit une ligne dans le journal des opérations (cahier 7.13)
export function journaliser(ctx, action) {
  D.journal.unshift({ id: nx('journal'), date: `${aujourdhui()} ${heureMaintenant()}`, user: ctx.login, role: libelleRole(ctx.role), action });
}

/* ---------- Patients ---------- */
export const dossierDe = (patId) => D.dossier.find((d) => d.pat == patId);
export const consultationsDe = (patId) => D.consult.filter((c) => c.pat == patId);
export function creerPatient(o) {
  const id = nx('patient');
  const { gs, ...reste } = o;
  D.patient.push({ id, code: 'P-' + String(id).padStart(4, '0'), ...reste });
  D.dossier.push({ id: nx('dossier'), pat: id, date: aujourdhui(), gs });
}
export function modifierPatient(id, o) {
  const { gs, ...reste } = o;
  Object.assign(trouver('patient', id), reste);
  dossierDe(id).gs = gs;
}

/* ---------- Personnel ---------- */
export function creerMedecin(o) {
  const id = nx('medecin');
  D.medecin.push({ id, mat: 'MED-' + String(id).padStart(3, '0'), fonction: 'Médecin', ...o, sv: [o.sv] });
}
export const modifierMedecin = (id, o) => Object.assign(trouver('medecin', id), { ...o, sv: [o.sv] });
export const creerService = (o) => D.service.push({ id: nx('service'), ...o });

/* ---------- Rendez-vous ---------- */
export function rdvVisibles(ctx) {
  if (ctx.role === 'med') return D.rdv.filter((r) => r.med == ctx.med);
  if (ctx.role === 'pat') return D.rdv.filter((r) => r.pat == ctx.pat);
  return D.rdv;
}
export const reprogramme = (r) => D.rdv.some((x) => x.rep == r.id);
// Rendez-vous annulé par un médecin (le serveur peut écrire « Médecin » ou « medecin »)
export const annuleParMedecin = (r) => !!r.ann && /m[eé]decin/i.test(String(r.ann.role || ''));
// L'heure du rendez-vous est arrivée : date passée, ou aujourd'hui à une heure déjà atteinte
export const heureArrivee = (r) => r.date < aujourdhui() || (r.date === aujourdhui() && r.heure <= heureMaintenant());

// Règles : pas de date/heure passée, pas de double réservation (lance une erreur sinon)
export function verifierRdv(o, ancien) {
  const change = !ancien || ancien.date !== o.date || ancien.heure !== o.heure;
  if (change && o.date < aujourdhui()) throw Error('La date du rendez-vous ne peut pas être dans le passé. Choisissez aujourd’hui ou une date future.');
  if (change && o.date === aujourdhui() && o.heure <= heureMaintenant()) throw Error('Cette heure est déjà passée. Choisissez une heure plus tard aujourd’hui ou un autre jour.');
  // une place annulée par un médecin n'est plus disponible : ni ce rendez-vous, ni un autre ne peut la reprendre
  if (change && D.rdv.some((x) => x.id != o.id && x.med == o.med && x.date === o.date && x.heure === o.heure && x.statut === 'Annulé' && annuleParMedecin(x)))
    throw Error('Cette place a été annulée par le médecin : elle n’est plus disponible. Choisissez une autre date ou une autre heure.');
  if (D.rdv.some((x) => x.id != o.id && x.med == o.med && x.date === o.date && x.heure === o.heure && x.statut !== 'Annulé'))
    throw Error('Ce médecin a déjà un rendez-vous à cette date et à cette heure. Choisissez une autre heure.');
}
export function creerRdv(o, ctx, rep) {
  const r = { id: nx('rdv'), date: o.date, heure: o.heure, motif: o.motif, med: o.med,
    pat: ctx.role === 'pat' ? ctx.pat : o.pat, statut: ctx.role === 'pat' ? 'Demandé' : 'Confirmé' };
  if (rep) r.rep = rep;
  D.rdv.push(r);
}
export const modifierRdv = (id, o) => Object.assign(trouver('rdv', id), o);
export const confirmerRdv = (id) => { trouver('rdv', id).statut = 'Confirmé'; };
export function annulerRdv(id, mode, motif, ctx) {
  const r = trouver('rdv', id);
  const lib = libelleRole(ctx.role);
  r.ann = { mot: motif, par: `${lib} (${ctx.login})`, role: lib, quand: `${aujourdhui()} ${heureMaintenant()}` };
  r.statut = mode === 'demande' ? 'Annulation demandée' : 'Annulé';
}
export function validerAnnulation(id, ctx) { const r = trouver('rdv', id); r.statut = 'Annulé'; r.ann.valide = ctx.login; }
export function refuserAnnulation(id) { const r = trouver('rdv', id); r.statut = 'Confirmé'; r.ann = null; }

/* ---------- Consultations ---------- */
export const consultVisibles = (ctx) => ctx.role === 'med' ? D.consult.filter((c) => c.med == ctx.med) : D.consult;
// Seuls les rendez-vous confirmés dont la date ET l'heure sont arrivées peuvent être consultés
export const rdvAConsulter = (ctx) => D.rdv.filter((r) => r.statut === 'Confirmé' && heureArrivee(r) && (ctx.role !== 'med' || r.med == ctx.med));
export function verifierConsultation(o) {
  const v = trouver('rdv', o.rdv);
  if (!v) throw Error('Aucun rendez-vous confirmé à consulter.');
  if (!heureArrivee(v)) throw Error('Ce rendez-vous n’a pas encore eu lieu : la consultation ne peut pas être enregistrée avant la date et l’heure du rendez-vous.');
  return v;
}
export function creerConsultation(o) {
  const v = verifierConsultation(o);
  D.consult.push({ id: nx('consult'), date: o.date, motif: o.motif, obs: o.obs, diag: o.diag, rdv: v.id, pat: v.pat, med: v.med });
  v.statut = 'Réalisé'; // le rendez-vous passe à « Réalisé »
}

/* ---------- Ordonnances ---------- */
export const ordoVisibles = (ctx) => ctx.role === 'med'
  ? D.ordo.filter((o) => trouver('consult', o.cons).med == ctx.med) : D.ordo;
export const stockProduit = (id) => D.lot.filter((l) => l.prod == id).reduce((a, l) => a + l.qte, 0);
export const estDelivree = (id) => {
  const o = D.ordo.find((x) => x.id == id);
  if (o && o.delivree !== undefined) return !!o.delivree; // mode API : le serveur dit si l'ordonnance est délivrée
  return D.mvt.some((m) => new RegExp(`ORD-${id}(?!\\d)`).test(m.motif));
};
export function creerOrdonnance(o) {
  if (!trouver('consult', o.cons)) throw Error('Aucune consultation à prescrire.');
  const lignes = [{ prod: o.prod, duree: o.duree, qte: o.qte }];
  if (o.prod2) lignes.push({ prod: o.prod2, duree: o.duree2 || '—', qte: o.qte2 || 1 });
  D.ordo.push({ id: nx('ordo'), date: aujourdhui(), cons: o.cons, lignes });
}
// Sortie de stock : lots qui périment le plus tôt d'abord, refus si le stock manque
export function delivrer(id, ctx) {
  const ordo = trouver('ordo', id);
  const dispo = new Map(D.lot.map((l) => [l.id, l.qte]));
  const sorties = [];
  for (const l of ordo.lignes) {
    let reste = l.qte;
    const lots = D.lot.filter((x) => x.prod == l.prod && dispo.get(x.id) > 0 && x.per >= aujourdhui())
      .sort((a, b) => (a.per < b.per ? -1 : 1));
    for (const x of lots) {
      const t = Math.min(reste, dispo.get(x.id));
      sorties.push([x, t]); dispo.set(x.id, dispo.get(x.id) - t); reste -= t;
    }
    if (reste > 0) throw Error('Stock insuffisant pour ' + nomProduit(l.prod) + ' : sortie refusée.');
  }
  sorties.forEach(([x, t]) => {
    x.qte -= t;
    D.mvt.push({ id: nx('mvt'), lot: x.id, type: 'Sortie', qte: t, date: aujourdhui(), motif: 'Vente – ORD-' + id });
  });
  journaliser(ctx, 'Sortie de stock : ORD-' + id);
}
