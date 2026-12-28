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
export function champs(liste, valeurs = {}) {
  return liste.map((f) => {
    const v = valeurs[f.n] ?? '';
    const lib = `<label>${E(f.l)}${f.req === false ? ' (facultatif)' : ''}</label>`;
    if (f.t === 'select') {
      return lib + `<select data-f="${f.n}">${f.o.map((x) =>
        `<option value="${E(x[0])}"${String(x[0]) === String(v) ? ' selected' : ''}>${E(x[1])}</option>`).join('')}</select>`;
    }
    return lib + `<input data-f="${f.n}" type="${f.t || 'text'}"${f.min ? ` min="${f.min}"` : ''} value="${E(v)}">`;
  }).join('');
}

// Lit le formulaire. Renvoie null (et met en rouge) s'il manque un champ obligatoire.
export function lireChamps(racine, liste) {
  const o = {};
  let manque = false;
  for (const f of liste) {
    const el = racine.querySelector(`[data-f="${f.n}"]`);
    if (!el) continue;
    let v = el.value;
    el.removeAttribute('aria-invalid');
    el.style.borderColor = '';
    if (!v && f.req !== false) {
      el.style.borderColor = 'var(--ba)';
      el.setAttribute('aria-invalid', 'true');
      manque = true;
      continue;
    }
    // Les adresses du personnel suivent le format retenu par la clinique :
    // une boîte simple, suivie obligatoirement du domaine Gmail.
    if (f.t === 'email' && v && !/^[a-z0-9]+(?:[._-][a-z0-9]+)*@gmail\.com$/i.test(v)) {
      el.style.borderColor = 'var(--ba)';
      el.setAttribute('aria-invalid', 'true');
      el.title = 'Saisissez une adresse au format nom@gmail.com';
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
