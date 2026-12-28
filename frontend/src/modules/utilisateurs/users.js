import { renderNavigation } from '../../utils/navigation.js';
import { apiRequest } from '../../services/api.js';

// Données temporaires utilisées pour présenter la liste des utilisateurs.
const demoUsers = [
  { name: 'Aïssatou Camara', login: 'acamara', role: 'Médecin', status: 'Actif', createdAt: '2026-12-28T09:12:00+01:00' },
  { name: 'Mamadou Keita', login: 'mkeita', role: 'Personnel d’accueil', status: 'Actif', createdAt: '2026-12-28T08:46:00+01:00' },
  { name: 'Fatoumata Diallo', login: 'fdiallo', role: 'Responsable de pharmacie', status: 'Actif', createdAt: '2026-12-27T17:25:00+01:00' },
  { name: 'Ibrahima Sory', login: 'iskeita', role: 'Personnel financier', status: 'Inactif', createdAt: '2026-06-12T10:00:00+01:00' },
];

// Protège les informations affichées dans les cellules du tableau.
function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

// Les dates MySQL arrivent au format ISO ; on les affiche dans le fuseau local.
function formatAccountDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(date).replace(',', ' ·');
}

// Affiche la page de gestion des utilisateurs de la clinique.
export function renderUsersPage(user) {
  const rows = demoUsers.map((item) => `
    <tr>
      <td data-label="Utilisateur"><div class="person-cell"><span class="avatar avatar-small">${escapeHtml(item.name.charAt(0))}</span><div><strong>${escapeHtml(item.name)}</strong><small>@${escapeHtml(item.login)}</small></div></div></td>
      <td data-label="Rôle">${escapeHtml(item.role || item.roles?.join(', ') || '—')}</td>
      <td data-label="Statut"><span class="status ${item.status === 'Actif' ? 'status-green' : 'status-muted'}">${escapeHtml(item.status)}</span></td>
      <td data-label="Compte créé le"><time class="account-created" datetime="${escapeHtml(item.createdAt)}">${escapeHtml(formatAccountDate(item.createdAt))}</time></td>
      <td data-label="Action"><button class="table-action" type="button" data-activate-user="${item.id || ''}" title="Activer ${escapeHtml(item.name)}">${item.status === 'Actif' ? 'Gérer' : 'Activer'}</button></td>
    </tr>
  `).join('');

  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">+</span> Clinique</div>
        <nav class="main-nav" aria-label="Navigation principale">${renderNavigation('utilisateurs', user.role)}</nav>
        <button class="nav-link logout-link" data-action="logout">Déconnexion</button>
      </aside>
      <main class="content">
        <header class="topbar"><div><p class="eyebrow">Administration</p><h1>Utilisateurs</h1></div><div class="user-chip"><span class="avatar">${escapeHtml(user.name.charAt(0))}</span><span>${escapeHtml(user.name)}</span></div></header>
        <section class="page-intro"><div><h2>Comptes et rôles</h2><p>Gérez les accès des personnes qui utilisent la plateforme.</p></div><button class="button button-primary button-fit" type="button">+ Ajouter un utilisateur</button></section>
        <section class="panel table-panel" aria-labelledby="users-title">
          <div class="panel-heading"><h2 id="users-title">Liste des utilisateurs <span class="count-badge">${demoUsers.length}</span></h2><input class="table-search" type="search" placeholder="Rechercher un utilisateur" aria-label="Rechercher un utilisateur" /></div>
          <div class="table-scroll"><table class="data-table"><thead><tr><th>Utilisateur</th><th>Rôle</th><th>Statut</th><th>Compte créé le</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table></div>
        </section>
      </main>
    </div>
  `;
}

// Remplace la maquette initiale par la liste réelle des comptes.
export async function syncUsersFromApi() {
  try {
    const result = await apiRequest('/auth/users');
    const users = result.utilisateurs || [];
    const body = document.querySelector('#users-title')?.closest('.panel')?.querySelector('tbody');
    if (!body) return false;
    body.innerHTML = users.map((item) => `<tr><td data-label="Utilisateur"><div class="person-cell"><span class="avatar avatar-small">${escapeHtml(item.name.charAt(0))}</span><div><strong>${escapeHtml(item.name)}</strong><small>@${escapeHtml(item.login)}</small></div></div></td><td data-label="Rôle">${escapeHtml(item.roles.join(', ') || '—')}</td><td data-label="Statut"><span class="status ${item.status === 'Actif' ? 'status-green' : 'status-muted'}">${escapeHtml(item.status)}</span></td><td data-label="Compte créé le"><time class="account-created" datetime="${escapeHtml(item.createdAt || '')}">${escapeHtml(formatAccountDate(item.createdAt))}</time></td><td data-label="Action"><button class="table-action" type="button" data-activate-user="${item.id}">${item.status === 'Actif' ? 'Gérer' : 'Activer'}</button></td></tr>`).join('') || '<tr><td colspan="5" class="empty-state">Aucun utilisateur.</td></tr>';
    document.querySelector('#users-title .count-badge')?.replaceChildren(document.createTextNode(String(users.length)));
    return true;
  } catch (error) {
    console.warn('Synchronisation des utilisateurs impossible.', error);
    return false;
  }
}
