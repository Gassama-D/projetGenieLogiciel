// Tests des pages médicales (Ahmadou Bah) — lancer : node --test tests/
// Prérequis : npm install --save-dev jsdom   (dans le dossier frontend)
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.sessionStorage = dom.window.sessionStorage;

const A = await import('../src/modules/medical-commun/acces.js');
const U = await import('../src/modules/medical-commun/ui.js');
const S = await import('../src/services/donnees-demo.js');
const { renderPatientsPage } = await import('../src/modules/patients/patients.js');
const { renderPersonnelPage } = await import('../src/modules/personnel/personnel.js');
const { renderRendezVousPage } = await import('../src/modules/rendez-vous/rendez-vous.js');
const { renderConsultationsPage } = await import('../src/modules/consultations/consultations.js');
const { renderOrdonnancesPage } = await import('../src/modules/ordonnances/ordonnances.js');

// Rôles écrits comme dans auth.js de Salim
const ROLES = { dg: 'Directeur général', admin: 'Administrateur', med: 'Médecin', accueil: 'Réception', pharma: 'Pharmacie', fin: 'Finance', pat: 'Patient' };
const user = (cle) => ({ name: 'Test ' + cle, login: cle, role: ROLES[cle] });
const PAGES = {
  'patients': renderPatientsPage, 'personnel': renderPersonnelPage, 'rendez-vous': renderRendezVousPage,
  'consultations': renderConsultationsPage, 'ordonnances': renderOrdonnancesPage
};
const ATTENDU = {
  'patients': { dg: 'r', med: 'r', accueil: 'w' },
  'personnel': { dg: 'r', admin: 'w' },
  'rendez-vous': { dg: 'r', med: 'w', accueil: 'w', pat: 'w' },
  'consultations': { dg: 'r', med: 'w' },
  'ordonnances': { med: 'w', pharma: 'r' }
};
const jour = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ctx = (cle, extra = {}) => ({ role: cle, med: 1, pat: 1, login: cle, ...extra });

/* 1. Reconnaissance du rôle */
test('roleOf reconnaît les 7 rôles écrits comme dans auth.js', () => {
  for (const [cle, lib] of Object.entries(ROLES)) assert.equal(A.roleOf({ role: lib }), cle, lib);
});
test('roleOf accepte une chaîne, un objet et un tableau', () => {
  assert.equal(A.roleOf('Médecin'), 'med');
  assert.equal(A.roleOf({ role: { nom: 'Patient' } }), 'pat');
  assert.equal(A.roleOf({ roles: ['Pharmacie'] }), 'pharma');
});
test('roleOf renvoie null pour un rôle inconnu ou absent', () => {
  assert.equal(A.roleOf(null), null);
  assert.equal(A.roleOf({ role: 'Inconnu' }), null);
});
test('medOf / patOf lisent medecinId et patientId, sinon 1', () => {
  assert.equal(A.medOf({ medecinId: 3 }), 3);
  assert.equal(A.patOf({ patientId: 4 }), 4);
  assert.equal(A.medOf({}), 1);
});

/* 2. Droits par page et par rôle (5 pages × 7 rôles) */
for (const page of Object.keys(PAGES)) {
  for (const cle of Object.keys(ROLES)) {
    const attendu = ATTENDU[page][cle] || null;
    test(`droit ${page} / ${cle} = ${attendu}`, () => {
      assert.equal(A.droit(page, user(cle)), attendu);
    });
  }
}

/* 3. Rendu des pages */
for (const page of Object.keys(PAGES)) {
  for (const cle of Object.keys(ROLES)) {
    const attendu = ATTENDU[page][cle] || null;
    test(`affichage ${page} / ${cle}`, () => {
      const html = PAGES[page](user(cle));
      assert.ok(html.includes('app-shell'), 'page complète');
      assert.ok(html.includes('data-action="logout"'), 'bouton déconnexion');
      if (!attendu) {
        assert.ok(html.includes('pas accès'), 'accès refusé');
        assert.ok(!html.includes('data-act="nouveau"'));
      } else if (attendu === 'r') {
        assert.ok(html.includes('Consultation seule'));
        assert.ok(!html.includes('data-act="nouveau"'));
      } else {
        assert.ok(!html.includes('Consultation seule'));
        assert.ok(!html.includes('pas accès'));
      }
    });
  }
}

/* 4. Confidentialité */
test('le DG voit un cadenas à la place des motifs de rendez-vous', () => {
  const html = renderRendezVousPage(user('dg'));
  assert.ok(html.includes('🔒'));
  assert.ok(!html.includes('Fièvre persistante'));
});
test('le DG ne voit ni motif ni diagnostic des consultations', () => {
  const html = renderConsultationsPage(user('dg'));
  assert.ok(html.includes('🔒'));
  assert.ok(!html.includes('Paludisme'));
});
test('le médecin voit les diagnostics de ses consultations', () => {
  assert.ok(renderConsultationsPage(user('med')).includes('Paludisme'));
});
test('la pharmacie ne voit aucun diagnostic dans les ordonnances', () => {
  const html = renderOrdonnancesPage(user('pharma'));
  assert.ok(!html.includes('Paludisme'));
});
test('le texte affiché est protégé contre le HTML injecté (E)', () => {
  assert.equal(U.E('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
});

/* 5. Règles des rendez-vous */
test('rendez-vous : date passée refusée', () => {
  assert.throws(() => S.verifierRdv({ date: jour(-1), heure: '10:00', med: 1 }), /passé/);
});
test('rendez-vous : heure passée aujourd’hui refusée', () => {
  assert.throws(() => S.verifierRdv({ date: S.aujourdhui(), heure: '00:00', med: 1 }), /heure est déjà passée/);
});
test('rendez-vous : date future acceptée', () => {
  assert.doesNotThrow(() => S.verifierRdv({ date: jour(30), heure: '10:00', med: 2 }));
});
test('rendez-vous : double réservation du même médecin refusée', () => {
  S.creerRdv({ date: jour(40), heure: '09:30', motif: 'Test', med: 2, pat: 1 }, ctx('accueil'));
  assert.throws(() => S.verifierRdv({ date: jour(40), heure: '09:30', med: 2 }), /déjà un rendez-vous/);
});
test('rendez-vous : un autre médecin à la même heure est accepté', () => {
  assert.doesNotThrow(() => S.verifierRdv({ date: jour(40), heure: '09:30', med: 3 }));
});
test('rendez-vous : créé par la réception = Confirmé, par le patient = Demandé', () => {
  S.creerRdv({ date: jour(41), heure: '08:00', motif: 'A', med: 1, pat: 2 }, ctx('accueil'));
  S.creerRdv({ date: jour(42), heure: '08:00', motif: 'B', med: 1 }, ctx('pat', { pat: 3 }));
  const a = S.D.rdv.find((r) => r.date === jour(41));
  const b = S.D.rdv.find((r) => r.date === jour(42));
  assert.equal(a.statut, 'Confirmé');
  assert.equal(b.statut, 'Demandé');
  assert.equal(b.pat, 3);
});
test('rendez-vous : le médecin ne voit que les siens, le patient que les siens', () => {
  assert.ok(S.rdvVisibles(ctx('med')).every((r) => r.med === 1));
  assert.ok(S.rdvVisibles(ctx('pat', { pat: 1 })).every((r) => r.pat === 1));
  assert.ok(S.rdvVisibles(ctx('accueil')).length >= S.rdvVisibles(ctx('med')).length);
});
test('annulation directe : statut Annulé, motif et auteur conservés, rien supprimé', () => {
  S.creerRdv({ date: jour(50), heure: '14:00', motif: 'C', med: 1, pat: 1 }, ctx('accueil'));
  const r = S.D.rdv.find((x) => x.date === jour(50));
  const avant = S.D.rdv.length;
  S.annulerRdv(r.id, 'direct', 'Médecin absent', ctx('med', { login: 'dr.conde' }));
  assert.equal(r.statut, 'Annulé');
  assert.equal(r.ann.mot, 'Médecin absent');
  assert.match(r.ann.par, /dr\.conde/);
  assert.equal(S.D.rdv.length, avant);
});
test('une place annulée par le médecin n’est plus disponible (ni pour le même rendez-vous, ni pour un autre)', () => {
  assert.throws(() => S.verifierRdv({ date: jour(50), heure: '14:00', med: 1 }), /annulée par le médecin/);
  assert.throws(() => S.verifierRdv({ date: jour(50), heure: '14:00', med: 1, pat: 2 }), /annulée par le médecin/);
  assert.doesNotThrow(() => S.verifierRdv({ date: jour(50), heure: '14:30', med: 1 })); // autre heure : libre
  assert.doesNotThrow(() => S.verifierRdv({ date: jour(50), heure: '14:00', med: 2 })); // autre médecin : libre
});
test('une place annulée par la réception ou le patient redevient disponible', () => {
  S.creerRdv({ date: jour(51), heure: '09:00', motif: 'C', med: 1, pat: 1 }, ctx('accueil'));
  const r = S.D.rdv.find((x) => x.date === jour(51));
  S.annulerRdv(r.id, 'direct', 'Patient absent', ctx('accueil', { login: 'recep' }));
  assert.equal(S.annuleParMedecin(r), false);
  assert.doesNotThrow(() => S.verifierRdv({ date: jour(51), heure: '09:00', med: 1 }));
});
test('reprogrammation : seule la réception, seulement après une annulation par un médecin, une seule fois', () => {
  const r = S.D.rdv.find((x) => x.date === jour(50));
  assert.equal(S.annuleParMedecin(r), true);
  assert.equal(S.reprogramme(r), false);
  S.creerRdv({ date: jour(52), heure: '10:00', motif: 'C', med: 1, pat: 1 }, ctx('accueil'), r.id);
  assert.equal(S.reprogramme(r), true);
  assert.equal(S.D.rdv.at(-1).rep, r.id);
});
test('demande d’annulation puis validation par la réception', () => {
  S.creerRdv({ date: jour(51), heure: '14:00', motif: 'D', med: 1, pat: 1 }, ctx('accueil'));
  const r = S.D.rdv.find((x) => x.date === jour(51));
  S.annulerRdv(r.id, 'demande', 'Voyage', ctx('pat'));
  assert.equal(r.statut, 'Annulation demandée');
  S.validerAnnulation(r.id, ctx('accueil'));
  assert.equal(r.statut, 'Annulé');
});
test('demande d’annulation refusée : retour à Confirmé', () => {
  S.creerRdv({ date: jour(52), heure: '14:00', motif: 'E', med: 1, pat: 1 }, ctx('accueil'));
  const r = S.D.rdv.find((x) => x.date === jour(52));
  S.annulerRdv(r.id, 'demande', 'Voyage', ctx('pat'));
  S.refuserAnnulation(r.id);
  assert.equal(r.statut, 'Confirmé');
  assert.equal(r.ann, null);
});
test('modifier un rendez-vous sans changer date/heure ne redéclenche pas le contrôle', () => {
  const r = S.D.rdv.find((x) => x.date === jour(41));
  assert.doesNotThrow(() => S.verifierRdv({ ...r, motif: 'autre' }, r));
});

/* 6. Patients */
test('patient : création avec code P-000x et dossier', () => {
  const n = S.D.patient.length;
  S.creerPatient({ nom: 'Test', prenom: 'Un', dn: '2000-01-01', sexe: 'F', tel: '1', adr: 'x', gs: 'A+' });
  const p = S.D.patient[n];
  assert.match(p.code, /^P-\d{4}$/);
  assert.equal(S.dossierDe(p.id).gs, 'A+');
});
test('patient : modification du groupe sanguin', () => {
  const p = S.D.patient.at(-1);
  S.modifierPatient(p.id, { nom: 'Test2', prenom: 'Un', dn: '2000-01-01', sexe: 'F', tel: '1', adr: 'x', gs: 'O-' });
  assert.equal(S.trouver('patient', p.id).nom, 'Test2');
  assert.equal(S.dossierDe(p.id).gs, 'O-');
});

/* 7. Consultations */
test('consultation : refusée sans rendez-vous', () => {
  assert.throws(() => S.creerConsultation({ rdv: 9999 }), /Aucun rendez-vous/);
});
test('consultation : le rendez-vous devient Réalisé et patient/médecin viennent du rendez-vous', () => {
  const r = S.D.rdv.find((x) => x.statut === 'Confirmé');
  S.creerConsultation({ rdv: r.id, date: jour(0), motif: 'm', obs: 'o', diag: 'd' });
  assert.equal(r.statut, 'Réalisé');
  const c = S.D.consult.at(-1);
  assert.equal(c.pat, r.pat);
  assert.equal(c.med, r.med);
});
test('consultation : le médecin ne voit que les siennes', () => {
  assert.ok(S.consultVisibles(ctx('med', { med: 1 })).every((c) => c.med === 1));
});

/* 8. Ordonnances et stock */
test('ordonnance : refusée sans consultation', () => {
  assert.throws(() => S.creerOrdonnance({ cons: 9999, prod: 1, qte: 1 }), /Aucune consultation/);
});
test('ordonnance : jusqu’à 2 lignes', () => {
  S.creerOrdonnance({ cons: 2, prod: 3, duree: '5 jours', qte: 5, prod2: 2, qte2: 3 });
  assert.equal(S.D.ordo.at(-1).lignes.length, 2);
});
test('délivrance : sortie de stock, motif ORD-n, stock diminué', () => {
  S.creerOrdonnance({ cons: 2, prod: 3, duree: '5 jours', qte: 5 });
  const o = S.D.ordo.at(-1);
  const avant = S.stockProduit(3);
  S.delivrer(o.id, ctx('pharma'));
  assert.equal(S.stockProduit(3), avant - 5);
  assert.ok(S.estDelivree(o.id));
  assert.ok(S.D.mvt.some((m) => m.type === 'Sortie' && m.motif === 'Vente – ORD-' + o.id));
});
test('délivrance : le lot qui périme le premier est utilisé d’abord', () => {
  const demain = new Date(`${S.aujourdhui()}T00:00:00`);
  demain.setDate(demain.getDate() + 1);
  const dateProche = `${demain.getFullYear()}-${String(demain.getMonth() + 1).padStart(2, '0')}-${String(demain.getDate()).padStart(2, '0')}`;
  S.D.lot.push({ id: 90, prod: 2, per: dateProche, qte: 4 }, { id: 91, prod: 2, per: '2999-01-01', qte: 100 });
  S.creerOrdonnance({ cons: 2, prod: 2, duree: '1 jour', qte: 3 });
  const o = S.D.ordo.at(-1);
  const lot90 = S.D.lot.find((l) => l.id === 90).qte;
  const lot91 = S.D.lot.find((l) => l.id === 91).qte;
  S.delivrer(o.id, ctx('pharma'));
  assert.equal(S.D.lot.find((l) => l.id === 90).qte, lot90 - 3);
  assert.equal(S.D.lot.find((l) => l.id === 91).qte, lot91);
});
test('délivrance : stock insuffisant = refus et rien n’est modifié', () => {
  S.creerOrdonnance({ cons: 2, prod: 1, duree: '1 jour', qte: 100000 });
  const o = S.D.ordo.at(-1);
  const avant = S.stockProduit(1);
  const mvt = S.D.mvt.length;
  assert.throws(() => S.delivrer(o.id, ctx('pharma')), /Stock insuffisant/);
  assert.equal(S.stockProduit(1), avant);
  assert.equal(S.D.mvt.length, mvt);
});
test('le médecin ne voit que les ordonnances de ses consultations', () => {
  assert.ok(S.ordoVisibles(ctx('med', { med: 1 })).every((o) => S.trouver('consult', o.cons).med === 1));
});

/* 9. Journal */
test('le journal reçoit une ligne à chaque sortie de stock', () => {
  const n = S.D.journal.length;
  S.creerOrdonnance({ cons: 2, prod: 3, duree: '1 jour', qte: 1 });
  S.delivrer(S.D.ordo.at(-1).id, ctx('pharma', { login: 'pharma1' }));
  assert.equal(S.D.journal.length, n + 1);
  assert.match(S.D.journal[0].action, /Sortie de stock/);
});

/* 10. Interface : clic sur « + Nouveau » */
test('clic sur « + Nouveau » (réception) ouvre le formulaire patient', () => {
  document.body.innerHTML = renderPatientsPage(user('accueil'));
  document.querySelector('[data-act="nouveau"]').click();
  assert.ok(document.querySelector('.ov.med input[data-f="nom"]'));
  document.querySelector('[data-act="fermer"]').click();
  assert.equal(document.querySelectorAll('.ov.med').length, 0);
});
test('formulaire patient : un champ obligatoire vide ne crée rien', () => {
  document.body.innerHTML = renderPatientsPage(user('accueil'));
  const n = S.D.patient.length;
  document.querySelector('[data-act="nouveau"]').click();
  document.querySelector('[data-act="enregistrer"]').click();
  assert.equal(S.D.patient.length, n);
  U.fermer();
});

test('personnel : une adresse email mal formée est refusée', () => {
  const zone = document.createElement('div');
  zone.innerHTML = '<input data-f="email" value="medecin@">';
  assert.equal(U.lireChamps(zone, [{ n: 'email', l: 'Email', t: 'email' }]), null);
  zone.innerHTML = '<input data-f="email" value="medecin@gmail.com">';
  assert.equal(U.lireChamps(zone, [{ n: 'email', l: 'Email', t: 'email' }]).email, 'medecin@gmail.com');
  zone.innerHTML = '<input data-f="email" value="medecin@clinique.gn">';
  assert.equal(U.lireChamps(zone, [{ n: 'email', l: 'Email', t: 'email' }]), null);
});

/* 7 bis. Consultation : pas avant la date du rendez-vous */
test('consultation : un rendez-vous futur n’est pas proposé et est refusé', () => {
  const futur = S.D.rdv.find((x) => x.statut === 'Confirmé') ;
  const f = { id: 9001, date: '2999-01-01', heure: '10:00', motif: 'x', statut: 'Confirmé', pat: futur.pat, med: futur.med };
  S.D.rdv.push(f);
  assert.ok(!S.rdvAConsulter({ role: 'accueil' }).some((x) => x.id === 9001));
  assert.throws(() => S.creerConsultation({ rdv: 9001, date: jour(0), motif: 'm' }), /pas encore eu lieu/);
  assert.equal(f.statut, 'Confirmé');
  S.D.rdv.splice(S.D.rdv.indexOf(f), 1);
});
test('nom du médecin : « Dr » n’est pas répété', () => {
  S.D.medecin.push({ id: 9002, nom: 'Dr Test Medecin', prenom: '', sv: [] }, { id: 9003, nom: 'Condé', prenom: 'Mohamed', sv: [] });
  assert.equal(S.nomMedecin(9002), 'Dr Test Medecin');
  assert.equal(S.nomMedecin(9003), 'Dr Mohamed Condé');
});

/* 7 ter. Consultation : l'heure compte aussi (rendez-vous du jour) */
test('consultation : un rendez-vous d’aujourd’hui dont l’heure n’est pas arrivée n’est pas proposé', () => {
  if (S.heureMaintenant() >= '23:58') return;
  const base = S.D.rdv.find((x) => x.statut === 'Confirmé');
  const f = { id: 9101, date: jour(0), heure: '23:59', motif: 'x', statut: 'Confirmé', pat: base.pat, med: base.med };
  S.D.rdv.push(f);
  assert.ok(!S.rdvAConsulter({ role: 'accueil' }).some((x) => x.id === 9101));
  assert.throws(() => S.creerConsultation({ rdv: 9101, date: jour(0), motif: 'm' }), /pas encore eu lieu/);
  assert.equal(f.statut, 'Confirmé');
  S.D.rdv.splice(S.D.rdv.indexOf(f), 1);
});
test('consultation : un rendez-vous d’aujourd’hui dont l’heure est arrivée est proposé', () => {
  if (S.heureMaintenant() <= '00:01') return;
  const base = S.D.rdv.find((x) => x.statut === 'Confirmé');
  const f = { id: 9102, date: jour(0), heure: '00:00', motif: 'x', statut: 'Confirmé', pat: base.pat, med: base.med };
  S.D.rdv.push(f);
  assert.ok(S.rdvAConsulter({ role: 'accueil' }).some((x) => x.id === 9102));
  S.D.rdv.splice(S.D.rdv.indexOf(f), 1);
});

test('page rendez-vous (réception) : Reprogrammer refuse la place annulée par le médecin, accepte une autre place', () => {
  S.creerRdv({ date: jour(60), heure: '11:00', motif: 'Suivi', med: 2, pat: 3 }, ctx('accueil'));
  const r = S.D.rdv.find((x) => x.date === jour(60));
  S.annulerRdv(r.id, 'direct', 'Congé', ctx('med', { login: 'dr.x' }));
  document.body.innerHTML = renderRendezVousPage(user('accueil'));
  document.querySelector(`[data-act="reprogrammer"][data-id="${r.id}"]`).click();
  // même place : refusée
  document.querySelector('.ov [data-f="date"]').value = jour(60);
  document.querySelector('.ov [data-f="heure"]').value = '11:00';
  document.querySelector('.ov [data-act="enregistrer"]').click();
  assert.match([...document.querySelectorAll('.ov')].at(-1).textContent, /annulée par le médecin/);
  assert.equal(S.reprogramme(r), false);
  // une autre place : acceptée, et le rendez-vous d'origine est marqué reprogrammé
  document.querySelector('.ov [data-f="date"]').value = jour(61);
  document.querySelector('.ov [data-f="heure"]').value = '11:00';
  document.querySelector('.ov [data-act="enregistrer"]').click();
  assert.equal(S.reprogramme(r), true);
  assert.equal(S.D.rdv.at(-1).statut, 'Confirmé');
});
