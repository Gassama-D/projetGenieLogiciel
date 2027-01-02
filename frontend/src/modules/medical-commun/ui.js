// ui.js — petits outils d'affichage partagés par les 5 pages médicales
import { injecterStyles } from './styles.js';
import { renderNavigation } from '../../utils/navigation.js'; // menu de Salim
import { chargementEnCours } from '../../services/api-medical.js';
injecterStyles(); // ajoute automatiquement les styles de la maquette

// Protège le texte avant de l'afficher (évite d'injecter du HTML)
export const E = (t) => String(t ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const COULEURS = {
  'Confirmé': 'ok', 'Réalisé': 'ok', 'Sortie enregistrée': 'ok', 'Valide': 'ok',
  'Demandé': 'wa', 'Annulation demandée': 'wa', 'À préparer': 'wa',
  'Annulé': 'ba'
};
export const badge = (s) => `<span class="b ${COULEURS[s] || ''}">${E(s)}</span>`;
export const bouton = (libelle, act, id) =>
  `<button class="btn s sm" data-act="${act}" data-id="${id}">${E(libelle)}</button>`;

// Barre du haut : recherche + « + Nouveau » ou « Consultation seule »
export function barre({ q, ecrire, nouveau = true }) {
  const droite = ecrire
    ? (nouveau ? '<button class="btn" data-act="nouveau">+ Nouveau</button>' : '')
    : '<span class="ro">Consultation seule</span>';
  return `<div class="tools"><input placeholder="Rechercher…" value="${E(q)}" data-act="search">${droite}</div>`;
}

export const onglets = (liste, actif) =>
  `<div class="tabs">${liste.map((t, i) =>
    `<button class="${i === actif ? 'on' : ''}" data-act="onglet" data-tab="${i}">${E(t)}</button>`).join('')}</div>`;

// Tableau : cols = [[titre, fonction(ligne) -> html]] ; actions = fonction(ligne) -> html ou null
export function tableau({ cols, lignes, actions, tableClass = '', rowClickable = true }) {
  const entete = cols.map((c) => `<th>${E(c[0])}</th>`).join('') + (actions ? '<th>Actions</th>' : '');
  const corps = lignes.map((r) =>
    `<tr${rowClickable ? ` class="cl" data-act="detail" data-id="${r.id}"` : ''}>` +
    cols.map((c) => `<td data-l="${E(c[0])}"><span class="cell-value">${c[1](r)}</span></td>`).join('') +
    (actions ? `<td data-noclick>${actions(r)}</td>` : '') + '</tr>').join('');
  const classe = tableClass ? ` ${E(tableClass)}` : '';
  return `<div class="tw${classe}"><table class="rt${classe}"><tr>${entete}</tr>${corps}</table>` +
      `${lignes.length ? '' : `<div class="empty">${chargementEnCours() ? 'Chargement des données…' : 'Aucun enregistrement.'}</div>`}</div>`;
}

// Recherche : garde les lignes dont le texte affiché contient la recherche
export function filtrer(cols, lignes, q) {
  const mot = q.trim().toLowerCase();
  if (!mot) return lignes;
  return lignes.filter((r) =>
    cols.map((c) => String(c[1](r)).replace(/<[^>]+>/g, ' ')).join(' ').toLowerCase().includes(mot));
}

export const kv = (cols, r) =>
  `<div class="kv">${cols.map((c) => `<span>${E(c[0])}</span><span>${c[1](r)}</span>`).join('')}</div>`;
export const kvPaires = (p) =>
  `<div class="kv">${p.map((x) => `<span>${E(x[0])}</span><span>${x[1]}</span>`).join('')}</div>`;


// Page complète : menu latéral + en-tête (même structure que dashboard.js de Salim)
export function coque(user, page, titre, contenu) {
  const nom = E(user?.name ?? user?.login ?? '');
  const role = E(user?.role ?? '');
  return `<div class="app-shell">
    <aside class="sidebar">
      <div class="brand"><span class="brand-mark">+</span> Clinique</div>
      <nav class="main-nav" aria-label="Navigation principale">${renderNavigation(page, user?.role)}</nav>
      <button class="nav-link logout-link" data-action="logout">Déconnexion</button>
    </aside>
    <main class="content">
      <header class="topbar"><div><p class="eyebrow">Espace ${role}</p><h1>${E(titre)}</h1></div>
        <div class="user-chip"><span class="avatar">${nom.charAt(0).toUpperCase()}</span><span>${nom}</span></div></header>
      ${contenu}
    </main>
  </div>`;
}
export const enveloppe = (mod, html) => `<section class="med" data-med="${mod}">${html}</section>`;
export const accesRefuse = () => '<div class="er">Vous n’avez pas accès à cette page.</div>';

// Fenêtres (modales)
export function ouvrir(mod, html) {
  const o = document.createElement('div');
  o.className = 'ov med';
  o.dataset.med = mod;
  o.innerHTML = `<div class="md">${html}</div>`;
  document.body.appendChild(o);
  return o;
}
export const fermer = () => document.querySelectorAll('.ov.med').forEach((e) => e.remove());
export const message = (mod, texte) =>
  ouvrir(mod, `<p>${E(texte)}</p><button class="btn w" data-act="fermer">OK</button>`);

// Formulaires : champs = [{ n:'nom', l:'Nom', t:'text|date|time|number|select', o:[[valeur, libelle]], num:true, req:false, min:'..' }]

// Heures : l'ecran montre « 20 h 00 » (24 h), le programme garde « 20:00 »
export const hFr = (h) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(h ?? ''));
  return m ? `${m[1].padStart(2, '0')} h ${m[2]}` : String(h ?? '');
};

// Dates : l'écran montre jj/mm/aaaa, le programme garde aaaa-mm-jj
export const isoVersFr = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso ?? '');
};
export function frVersIso(texte) {
  const t = String(texte ?? '').trim();
  let j; let m; let a;
  let r = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (r) [, j, m, a] = r;
  else { r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t); if (!r) return null; [, a, m, j] = r; }
  const d = new Date(Date.UTC(+a, +m - 1, +j));
  if (d.getUTCFullYear() !== +a || d.getUTCMonth() !== +m - 1 || d.getUTCDate() !== +j) return null; // 31/02 par exemple
  return `${a}-${String(m).padStart(2, '0')}-${String(j).padStart(2, '0')}`;
}

export function champs(liste, valeurs = {}) {
  return liste.map((f) => {
    const v = valeurs[f.n] ?? '';
    const lib = `<label>${E(f.l)}${f.req === false ? ' (facultatif)' : ''}</label>`;
    if (f.t === 'select') {
      return lib + `<select data-f="${f.n}">${f.o.map((x) =>
        `<option value="${E(x[0])}"${String(x[0]) === String(v) ? ' selected' : ''}>${E(x[1])}</option>`).join('')}</select>`;
    }
    if (f.t === 'datefr') { // date de naissance : texte jj/mm/aaaa (le navigateur impose sinon mm/jj/aaaa)
      return lib + `<input data-f="${f.n}" data-datefr type="text" inputmode="numeric" maxlength="10" placeholder="jj/mm/aaaa" value="${E(isoVersFr(v))}">`;
    }
    if (f.t === 'heure') { // heure en 24 h : deux listes (heures, minutes), pas de AM/PM
      const [h = '', m = ''] = String(v).split(':');
      const opt = (n, choisi) => Array.from({ length: n }, (_, i) => { const x = String(i).padStart(2, '0'); return `<option value="${x}"${x === choisi ? ' selected' : ''}>${x}</option>`; }).join('');
      return lib + `<input data-f="${f.n}" type="hidden" value="${E(v)}"><div class="hm"><select data-hm="h" aria-label="Heures"><option value="">--</option>${opt(24, h)}</select><span>heures :</span>`
        + `<select data-hm="m" aria-label="Minutes"><option value="">--</option>${opt(60, m)}</select><span>minutes</span></div>`;
    }
    const attrs = (f.min ? ` min="${f.min}"` : '') + (f.max ? ` max="${f.max}"` : '') + (f.ml ? ` maxlength="${f.ml}"` : '')
      + (f.ph ? ` placeholder="${E(f.ph)}"` : '') + (f.entier ? ' step="1" inputmode="numeric" data-entier' : '');
    return lib + `<input data-f="${f.n}" type="${f.t || 'text'}"${attrs} value="${E(v)}">`;
  }).join('');
}

const couleur = (el, c) => (el.type === 'hidden' && el.nextElementSibling ? el.nextElementSibling.querySelectorAll('select') : [el]).forEach((x) => { x.style.borderColor = c; });

// Lit le formulaire. Renvoie null (et met en rouge) s'il manque un champ obligatoire.
export function lireChamps(racine, liste) {
  const o = {};
  let manque = false;
  for (const f of liste) {
    const el = racine.querySelector(`[data-f="${f.n}"]`);
    if (!el) continue;
    let v = el.value;
    el.removeAttribute('aria-invalid');
    couleur(el, '');
    if (!v && f.req !== false) {
      couleur(el, 'var(--ba)');
      el.setAttribute('aria-invalid', 'true');
      manque = true;
      continue;
    }
    // Les adresses du personnel suivent le format retenu par la clinique :
    // une boîte simple, suivie obligatoirement du domaine Gmail.
    if (f.t === 'email' && v && !/^[a-z0-9]+(?:[._-][a-z0-9]+)*@gmail\.com$/i.test(v)) {
      couleur(el, 'var(--ba)');
      el.setAttribute('aria-invalid', 'true');
      el.title = 'Saisissez une adresse au format nom@gmail.com';
      manque = true;
      continue;
    }
        if (f.t === 'datefr' && v) { // jj/mm/aaaa vers aaaa-mm-jj ; une date impossible ou future est refusée
      const iso = frVersIso(v);
      if (!iso || iso < '1900-01-01' || (f.passe && iso > new Date().toISOString().slice(0, 10))) {
        couleur(el, 'var(--ba)');
        el.setAttribute('aria-invalid', 'true');
        manque = true;
        continue;
      }
      v = iso;
    }
    if (f.entier && v && !/^\d+$/.test(v)) { // jamais négatif ni décimal
      couleur(el, 'var(--ba)');
      el.setAttribute('aria-invalid', 'true');
      manque = true;
      continue;
    }
    if (f.t === 'number' || f.num) v = Number(v);
    o[f.n] = v;
  }
  return manque ? null : o;
}

// Chaque page enregistre ici sa fonction qui réagit aux clics
const gestionnaires = {};
export const enregistrer = (mod, fn) => { gestionnaires[mod] = fn; };

function recevoir(e) {
  const el = e.target.closest && e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (e.type === 'click' && act === 'search') return;
  if (e.type === 'input' && act !== 'search') return;
  if (act === 'fermer') { const ov = el.closest('.ov'); if (ov) ov.remove(); return; }
  if (act === 'detail' && e.target.closest('td[data-noclick]')) return;
  const zone = el.closest('[data-med]');
  if (!zone) return;
  const fn = gestionnaires[zone.dataset.med];
  if (fn) fn(act, el, zone);
}
if (!globalThis.__medUi) {
  document.addEventListener('click', recevoir);
  document.addEventListener('input', recevoir);
    document.addEventListener('input', (e) => { // met les « / » tout seul et retire tout ce qui n'est pas un chiffre
    const el = e.target;
    if (!el.matches) return;
    if (el.matches('[data-datefr]')) {
      const brut = /^\d{4}-\d{2}-\d{2}$/.test(el.value) ? isoVersFr(el.value) : el.value;
      const c = brut.replace(/\D/g, '').slice(0, 8);
      el.value = c.length > 4 ? `${c.slice(0, 2)}/${c.slice(2, 4)}/${c.slice(4)}` : c.length > 2 ? `${c.slice(0, 2)}/${c.slice(2)}` : c;
    }
    if (el.matches('[data-entier]') && el.value && !/^\d+$/.test(el.value)) el.value = el.value.replace(/\D/g, '');
  });
  document.addEventListener('change', (e) => { // les listes heures / minutes remplissent le champ cache hh:mm
    const z = e.target.closest && e.target.closest('.hm');
    if (!z || !e.target.matches('[data-hm]')) return;
    const h = z.querySelector('[data-hm="h"]'); const m = z.querySelector('[data-hm="m"]');
    if (h.value && !m.value) m.value = '00';
    z.previousElementSibling.value = h.value && m.value ? `${h.value}:${m.value}` : '';
  });
  document.addEventListener('keydown', (e) => { // empêche de taper « - » « + » « . » « , » « e » dans une quantité
    if (e.target.matches && e.target.matches('[data-entier]') && ['-', '+', '.', ',', 'e', 'E'].includes(e.key)) e.preventDefault();
  });
  globalThis.__medUi = true;
}

// Redessine la page sans perdre le curseur de la recherche
export function rafraichir(mod, html) {
  const z = document.querySelector(`section[data-med="${mod}"]`);
  if (!z) return;
  const actif = document.activeElement;
  const garde = actif && actif.matches && actif.matches('[data-act="search"]');
  z.innerHTML = html;
  if (garde) {
    const i = z.querySelector('[data-act="search"]');
    i.focus();
    i.setSelectionRange(i.value.length, i.value.length);
  }
}
