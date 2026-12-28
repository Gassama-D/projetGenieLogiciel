// Éléments d'affichage communs aux trois modules pharmacie, stocks et matériel :
// cadre de la page, messages, indicateurs, styles et gestion des clics/formulaires.
import { renderNavigation } from '../../utils/navigation.js';

// Protège les informations affichées dans le HTML contre les caractères inattendus.
export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

// Transforme 2026-12-19 23:51 en 19/12/2026 23:51 (l'heure est conservée si elle existe).
export function formatDateTime(value) {
  const [date, time] = String(value).split(' ');
  return time ? `${formatDate(date)} ${time}` : formatDate(date);
}

// Transforme 2026-12-19 en 19/12/2026.
export function formatDate(iso) {
  return String(iso).split('-').reverse().join('/');
}

// Classe de couleur d'un badge selon le code d'état.
export const badgeClass = { ok: 'status-green', proche: 'status-amber', bas: 'status-amber', retard: 'status-red', rupture: 'status-red', perime: 'status-red', epuise: 'status-muted', na: 'status-muted' };

// Styles propres à ces modules, ajoutés une seule fois. Ils complètent main.css sans le modifier.
const STYLE_ID = 'pharmacie-styles';
const styles = `
  /* Sur téléphone, sans cette règle, un grand tableau élargit toute la page au lieu de défiler dans son cadre. */
  .app-shell > .content { min-width: 0; }
  .module-toolbar { display: flex; flex-wrap: wrap; gap: .75rem; }
  .module-toolbar .button { width: auto; margin-top: 0; white-space: nowrap; }
  .form-panel { margin-bottom: 1.25rem; }
  .module-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 1rem; align-items: end; padding-top: 1.1rem; }
  .module-form label { margin: 0 0 .4rem; }
  .module-form select, .table-search, .module-form input { width: 100%; }
  select { border: 1px solid var(--line); border-radius: .6rem; padding: .8rem .9rem; font: inherit; color: inherit; background: #fff; }
  .form-hint { grid-column: 1 / -1; margin: 0; color: var(--muted); font-size: .9rem; }
  .form-actions { display: flex; flex-wrap: wrap; gap: .75rem; grid-column: 1 / -1; }
  .form-actions .button { width: auto; margin-top: 0; }
  .notice { margin: 0 0 1rem; padding: .85rem 1.1rem; border-radius: .7rem; font-weight: 600; }
  .notice-ok { color: #0e775f; background: #d8f0eb; }
  .notice-error { color: #a83232; background: #fff0f0; border: 1px solid #f5d0d0; }
  .status-amber { color: #8a5a00; background: #fdf1d6; }
  .status-red { color: #a83232; background: #fff0f0; }
  .empty-row { color: var(--muted); text-align: center; }
  .row-actions { display: flex; flex-wrap: wrap; gap: .4rem; }
  .qty { font-variant-numeric: tabular-nums; font-weight: 700; }
  .nowrap { white-space: nowrap; }
  @media (max-width: 620px) {
    .module-toolbar { width: 100%; }
    .module-toolbar .button, .form-actions .button { width: 100%; }
    .module-form input, .module-form select, .table-action { min-height: 2.75rem; }
  }
`;

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = styles;
  document.head.append(style);
}

// Les pages sont reconstruites à chaque navigation : on écoute donc le document une seule fois,
// puis on retrouve l'action ou le formulaire grâce aux attributs data-pharma-*.
const actions = {};
const forms = {};
let listening = false;

export function registerAction(name, handler) {
  actions[name] = handler;
}

export function registerForm(name, handler) {
  forms[name] = handler;
}

// Demande à l'application de réafficher la page courante.
// L'application écoute « popstate » (navigation actuelle) ; « hashchange » reste pour l'ancienne version.
export function refresh() {
  window.dispatchEvent(new Event('popstate'));
  window.dispatchEvent(new Event('hashchange'));
}

// Retourne la personne connectée, enregistrée par le module de connexion.
export function currentUser() {
  try {
    return JSON.parse(sessionStorage.getItem('clinicUser') || 'null');
  } catch {
    return null;
  }
}

function listen() {
  if (listening) return;
  listening = true;

  document.addEventListener('click', (event) => {
    const element = event.target.closest('[data-pharma-action]');
    const handler = element && actions[element.dataset.pharmaAction];
    if (handler) handler(element);
  });

  document.addEventListener('submit', (event) => {
    const form = event.target.closest('[data-pharma-form]');
    const handler = form && forms[form.dataset.pharmaForm];
    if (!handler) return;
    event.preventDefault();
    handler(form);
  });

  // Recherche instantanée dans un tableau : on masque simplement les lignes qui ne correspondent pas.
  document.addEventListener('input', (event) => {
    const input = event.target.closest('[data-filter-table]');
    if (!input) return;
    const query = input.value.trim().toLowerCase();
    document.querySelectorAll(`${input.dataset.filterTable} tbody tr[data-search]`).forEach((row) => {
      row.hidden = query !== '' && !row.dataset.search.includes(query);
    });
  });
}

// Message de confirmation ou d'erreur affiché une seule fois au-dessus du contenu.
export function renderNotice(ui) {
  const html = ui.error
    ? `<p class="notice notice-error" role="alert">${escapeHtml(ui.error)}</p>`
    : ui.message
      ? `<p class="notice notice-ok" role="status">${escapeHtml(ui.message)}</p>`
      : '';
  ui.error = '';
  ui.message = '';
  return html;
}

// Erreur du serveur : bandeau qui reste affiché tant que le problème dure (contrairement à renderNotice).
export function renderServerError(message) {
  return message ? `<p class="notice notice-error" role="alert" data-server-error>${escapeHtml(message)}</p>` : '';
}

// Ligne d'indicateurs : chaque élément est [titre, valeur, détail].
export function renderIndicators(items) {
  return `<section class="indicator-grid" aria-label="Indicateurs">${items
    .map(([label, value, detail]) => `<article class="indicator-card"><p>${escapeHtml(label)}</p><strong>${escapeHtml(value)}</strong><span>${escapeHtml(detail)}</span></article>`)
    .join('')}</section>`;
}

// Cadre commun de la page : menu latéral, titre et contenu.
export function renderShell(user, { page, eyebrow, title, content }) {
  injectStyles();
  listen();

  const displayName = escapeHtml(user.name);
  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">+</span> Clinique</div>
        <nav class="main-nav" aria-label="Navigation principale">${renderNavigation(page, user.role)}</nav>
        <button class="nav-link logout-link" data-action="logout">Déconnexion</button>
      </aside>
      <main class="content">
        <header class="topbar"><div><p class="eyebrow">${escapeHtml(eyebrow)}</p><h1>${escapeHtml(title)}</h1></div><div class="user-chip"><span class="avatar">${displayName.charAt(0).toUpperCase()}</span><span>${displayName}</span></div></header>
        ${content}
      </main>
    </div>
  `;
}
