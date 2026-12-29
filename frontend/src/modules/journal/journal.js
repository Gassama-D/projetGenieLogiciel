import { renderNavigation } from '../../utils/navigation.js';
import { apiRequest } from '../../services/api.js';

let journalOperations = [];
let eventsBound = false;
const demoActivities = [
  { created_at: '2026-12-28T09:12:00', nom_complet: 'Aïssatou Camara', operation: 'Connexion à la plateforme', role: 'Sécurité' },
  { created_at: '2026-12-28T08:47:00', nom_complet: 'Mamadou Keita', operation: 'Rendez-vous confirmé', role: 'Rendez-vous' },
  { created_at: '2026-12-27T17:25:00', nom_complet: 'Fatoumata Diallo', operation: 'Stock modifié', role: 'Stock' },
  { created_at: '2026-12-27T16:03:00', nom_complet: 'Salim Diaby', operation: 'Utilisateur ajouté', role: 'Administration' },
];

function escapeHtml(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(date).replace(',', ' ·');
}

function categoryFor(item) {
  if (item.type) return item.type;
  const value = String(item.operation || item.action || '').toLowerCase();
  if (value.includes('rendez')) return '◷';
  if (value.includes('stock') || value.includes('pharma') || value.includes('produit')) return 'Stock';
  if (value.includes('connexion') || value.includes('authent') || value.includes('mot de passe')) return 'Sécurité';
  if (value.includes('utilisateur') || value.includes('compte') || value.includes('rôle')) return 'Administration';
  if (value.includes('patient') || value.includes('consultation') || value.includes('ordonnance')) return 'Médical';
  return 'Opération';
}

function eventIcon(category) {
  if (category === 'Rendez-vous') return '◷';
  if (category === 'Stock') return '▣';
  if (category === 'Sécurité') return '⌑';
  if (category === 'Administration') return '♙';
  if (category === 'Médical') return '✚';
  return '•';
}

function renderRows(items) {
  return items.map((item) => {
    const category = categoryFor(item);
    return `<tr><td data-label="Date et heure" class="journal-time"><time datetime="${escapeHtml(item.created_at || '')}">${escapeHtml(formatDateTime(item.created_at || item.time))}</time></td><td data-label="Utilisateur"><div class="journal-actor"><span aria-hidden="true">${eventIcon(category)}</span><strong>${escapeHtml(item.nom_complet || item.login || item.actor || 'Système')}</strong></div></td><td data-label="Action">${escapeHtml(item.operation || item.action)}</td><td data-label="Élément concerné">${escapeHtml(item.cible || item.target || '—')}</td><td data-label="Catégorie"><span class="journal-tag">${escapeHtml(category)}</span></td></tr>`;
  }).join('') || '<tr><td colspan="5" class="empty-state">Aucune opération pour ce filtre.</td></tr>';
}

function renderCurrentRows() {
  const select = document.querySelector('[data-journal-filter]');
  const category = select?.value || '';
  const rows = document.querySelector('[data-journal-rows]');
  if (!rows) return;
  const filtered = category ? journalOperations.filter((item) => categoryFor(item) === category) : journalOperations;
  rows.innerHTML = renderRows(filtered);
}

function escapeCsv(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

function exportJournal() {
  const rows = [['Date et heure', 'Utilisateur', 'Action', 'Élément', 'Catégorie'], ...journalOperations.map((item) => [formatDateTime(item.created_at || item.time), item.nom_complet || item.login || item.actor || 'Système', item.operation || item.action, item.cible || item.target || '', categoryFor(item)])];
  const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(';')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'journal-clinique.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function bindEvents() {
  if (eventsBound) return;
  eventsBound = true;
  document.addEventListener('change', (event) => {
    if (event.target.matches('[data-journal-filter]')) renderCurrentRows();
  });
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-export-journal]')) exportJournal();
  });
}

export function renderJournalPage(user) {
  bindEvents();
  journalOperations = demoActivities;
  const categories = [...new Set(journalOperations.map(categoryFor))];
  return `<div class="app-shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">+</span> Clinique</div><nav class="main-nav" aria-label="Navigation principale">${renderNavigation('journal', user.role)}</nav><button class="nav-link logout-link" data-action="logout">Déconnexion</button></aside><main class="content"><header class="topbar"><div><p class="eyebrow">Traçabilité</p><h1>Journal des opérations</h1></div><div class="user-chip"><span class="avatar">${escapeHtml(user.name.charAt(0))}</span><span>${escapeHtml(user.name)}</span></div></header><section class="page-intro"><div><h2>Activité récente</h2><p>Consultez les actions réalisées par les utilisateurs de la clinique.</p></div><button class="button button-secondary button-fit" data-export-journal type="button">Exporter le journal</button></section><section class="panel table-panel" aria-labelledby="journal-title"><div class="panel-heading"><h2 id="journal-title">Dernières opérations</h2><select class="table-search" data-journal-filter aria-label="Filtrer par type"><option value="">Tous les événements</option>${categories.map((category) => `<option>${escapeHtml(category)}</option>`).join('')}</select></div><div class="table-scroll"><table class="data-table"><thead><tr><th>Date et heure</th><th>Utilisateur</th><th>Action</th><th>Élément concerné</th><th>Catégorie</th></tr></thead><tbody data-journal-rows>${renderRows(journalOperations)}</tbody></table></div></section></main></div>`;
}

export async function syncJournalFromApi() {
  try {
    const result = await apiRequest('/journal?limite=100');
    journalOperations = result.operations || [];
    const select = document.querySelector('[data-journal-filter]');
    if (select) {
      const categories = [...new Set(journalOperations.map(categoryFor))];
      select.innerHTML = '<option value="">Tous les événements</option>' + categories.map((category) => `<option>${escapeHtml(category)}</option>`).join('');
    }
    renderCurrentRows();
    return true;
  } catch (error) {
    console.warn('Synchronisation du journal impossible.', error);
    const rows = document.querySelector('[data-journal-rows]');
    if (rows) rows.innerHTML = `<tr><td colspan="5" class="empty-state">${escapeHtml(error.message || 'Impossible de charger le journal.')}</td></tr>`;
    return false;
  }
}
