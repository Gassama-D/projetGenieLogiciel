import { renderNavigation } from '../../utils/navigation.js';
import { apiRequest } from '../../services/api.js';

// Historique de démonstration en attendant la connexion à la base de données.
const activities = [
  { time: '09:12', actor: 'Aïssatou Camara', action: 'Connexion à la plateforme', target: 'Compte utilisateur', type: 'Sécurité' },
  { time: '08:47', actor: 'Mamadou Keita', action: 'Rendez-vous confirmé', target: 'RDV #RD-2048', type: 'Rendez-vous' },
  { time: 'Hier, 17:25', actor: 'Fatoumata Diallo', action: 'Stock modifié', target: 'Paracétamol 500 mg', type: 'Stock' },
  { time: 'Hier, 16:03', actor: 'Salim Diaby', action: 'Utilisateur ajouté', target: 'Compte finance', type: 'Administration' },
];

// Évite d'insérer directement une valeur non contrôlée dans le HTML.
function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

// Affiche l'historique des actions importantes réalisées dans l'application.
export function renderJournalPage(user) {
  const rows = activities.map((item) => `
    <tr><td class="journal-time">${escapeHtml(item.time)}</td><td><strong>${escapeHtml(item.actor)}</strong></td><td>${escapeHtml(item.action)}</td><td>${escapeHtml(item.target)}</td><td><span class="journal-tag">${escapeHtml(item.type)}</span></td></tr>
  `).join('');

  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">+</span> Clinique</div>
        <nav class="main-nav" aria-label="Navigation principale">${renderNavigation('journal', user.role)}</nav>
        <button class="nav-link logout-link" data-action="logout">Déconnexion</button>
      </aside>
      <main class="content">
        <header class="topbar"><div><p class="eyebrow">Traçabilité</p><h1>Journal des opérations</h1></div><div class="user-chip"><span class="avatar">${escapeHtml(user.name.charAt(0))}</span><span>${escapeHtml(user.name)}</span></div></header>
        <section class="page-intro"><div><h2>Activité récente</h2><p>Consultez les actions réalisées par les utilisateurs de la clinique.</p></div><button class="button button-secondary button-fit" type="button">Exporter le journal</button></section>
        <section class="panel table-panel" aria-labelledby="journal-title">
          <div class="panel-heading"><h2 id="journal-title">Dernières opérations</h2><select class="table-search" aria-label="Filtrer par type"><option>Tous les événements</option><option>Sécurité</option><option>Administration</option><option>Stock</option></select></div>
          <div class="table-scroll"><table class="data-table"><thead><tr><th>Heure</th><th>Utilisateur</th><th>Action</th><th>Élément concerné</th><th>Catégorie</th></tr></thead><tbody>${rows}</tbody></table></div>
        </section>
      </main>
    </div>
  `;
}

// Charge les opérations réellement journalisées par le backend.
export async function syncJournalFromApi() {
  try {
    const result = await apiRequest('/journal?limite=100');
    const rows = document.querySelector('[aria-labelledby="journal-title"] tbody');
    if (!rows) return false;
    rows.innerHTML = (result.operations || []).map((item) => `<tr><td class="journal-time">${escapeHtml(item.created_at || '—')}</td><td><strong>${escapeHtml(item.nom_complet || item.login || 'Système')}</strong></td><td>${escapeHtml(item.operation)}</td><td>—</td><td><span class="journal-tag">${escapeHtml(item.role || 'Système')}</span></td></tr>`).join('') || '<tr><td colspan="5" class="empty-state">Aucune opération journalisée.</td></tr>';
    return true;
  } catch (error) {
    console.warn('Synchronisation du journal impossible.', error);
    return false;
  }
}
