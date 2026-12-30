import { renderUsersPage } from '../utilisateurs/users.js';
import { renderJournalPage } from '../journal/journal.js';
import { renderFinanceDashboard, renderFinancePage } from '../finance/finance.js';
import { renderPharmaciePage } from '../pharmacie/pharmacie.js';
import { renderStocksPage } from '../stocks/stocks.js';
import { renderMaterielPage } from '../materiel/materiel.js';
import { renderPatientsPage } from '../patients/patients.js';
import { renderPersonnelPage } from '../personnel/personnel.js';
import { renderRendezVousPage } from '../rendez-vous/rendez-vous.js';
import { renderConsultationsPage } from '../consultations/consultations.js';
import { renderOrdonnancesPage } from '../ordonnances/ordonnances.js';
import { canAccessPage, defaultPageForRole, renderNavigation } from '../../utils/navigation.js';
import { apiRequest } from '../../services/api.js';
import { welcomeGreeting } from '../../utils/greeting.js';

const indicatorsForRole = (role) => {
  if (role === 'Administrateur') return [
    ['Comptes actifs', 'comptes_actifs', 'Comptes autorisés'],
    ['Personnel', 'personnel', 'Fiches enregistrées'],
    ['Matériel', 'materiel', 'Équipements suivis'],
    ['Sauvegardes', 'sauvegardes', 'Sauvegardes disponibles'],
  ];
  if (['Responsable de pharmacie', 'Pharmacie'].includes(role)) return [
    ['Stock à surveiller', 'stocks_faibles', 'Produits sous le seuil'],
  ];
  if (role === 'Patient') return [];
  return [
    ['Patients', 'patients', 'Données du serveur'],
    ['Rendez-vous', 'rendez_vous', 'Rendez-vous enregistrés'],
    ['Consultations', 'consultations', 'Consultations enregistrées'],
    ...(role === 'Directeur général' ? [['Stock à surveiller', 'stocks_faibles', 'Produits sous le seuil']] : []),
  ];
};

const quickActionsForRole = (role) => {
  const actions = role === 'Administrateur'
    ? [['utilisateurs', 'Utilisateurs', 'Comptes et demandes d’accès', '♙'], ['personnel', 'Personnel', 'Médecins et services', '⚕'], ['materiel', 'Matériel', 'Équipements de la clinique', '▣'], ['journal', 'Journal', 'Historique des opérations', '◷'], ['stocks', 'Stocks', 'Lots et mouvements', '▣'], ['pharmacie', 'Pharmacie', 'Produits et délivrances', '▤'], ['facturation', 'Facturation', 'Suivi financier', '₣'], ['paiements', 'Paiements', 'Encaissements', '₣'], ['sauvegardes', 'Sauvegardes', 'État des données', '↻']]
    : role === 'Directeur général'
      ? [['personnel', 'Personnel', 'Médecins et services', '⚕'], ['journal', 'Journal', 'Historique des opérations', '◷'], ['stocks', 'Stocks', 'État des produits', '▣'], ['pharmacie', 'Pharmacie', 'Produits et délivrances', '▤'], ['materiel', 'Matériel', 'Équipements de la clinique', '▣'], ['facturation', 'Facturation', 'Suivi financier', '₣'], ['paiements', 'Paiements', 'Encaissements', '₣'], ['sauvegardes', 'Sauvegardes', 'État des données', '↻']]
      : role === 'Médecin'
        ? [['patients', 'Patients', 'Dossiers accessibles', '♙'], ['rendez-vous', 'Rendez-vous', 'Votre planning', '◷'], ['consultations', 'Consultations', 'Suivi médical', '✚'], ['ordonnances', 'Ordonnances', 'Prescriptions', '▤']]
        : role === 'Responsable de pharmacie' || role === 'Pharmacie'
          ? [['pharmacie', 'Pharmacie', 'Produits et délivrances', '▣'], ['stocks', 'Stocks', 'Lots et mouvements', '↕'], ['ordonnances', 'Ordonnances', 'Délivrances à traiter', '▤']]
          : role === 'Patient'
            ? [['rendez-vous', 'Mes rendez-vous', 'Consulter ou demander un rendez-vous', '◷']]
          : [];
  return actions.map(([page, label, description, icon]) => `<a class="quick-action" href="#${page}"><span aria-hidden="true">${icon}</span><div><strong>${label}</strong><small>${description}</small></div><b aria-hidden="true">→</b></a>`).join('');
};

// Protège les informations affichées dans le HTML contre les caractères inattendus.
function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

// Cette fonction construit le tableau de bord principal.
export function renderDashboard(user, page = 'dashboard') {
  // Le profil Finance possède un tableau de bord adapté à ses indicateurs.
  if (['Finance', 'Personnel financier'].includes(user.role)) return renderFinanceDashboard(user);

  const displayName = escapeHtml(user.name);
  const displayRole = escapeHtml(user.role);
  const greeting = escapeHtml(welcomeGreeting(user));
  const avatarLetter = displayName.charAt(0).toUpperCase();
  const indicators = indicatorsForRole(user.role);
  const dashboardActions = quickActionsForRole(user.role);

  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">+</span> Clinique</div>
        <nav class="main-nav" aria-label="Navigation principale">${renderNavigation(page, user.role)}</nav>
        <button class="nav-link logout-link" data-action="logout">Déconnexion</button>
      </aside>
      <main class="content">
        <header class="topbar">
          <div>
            <p class="eyebrow">Espace ${displayRole}</p>
            <h1>Tableau de bord</h1>
          </div>
          <div class="user-chip"><span class="avatar">${avatarLetter}</span><span>${displayName}</span></div>
        </header>
        <section class="welcome-card">
          <div>
            <p class="eyebrow">Aujourd'hui</p>
            <h2>${greeting}</h2>
            <p>Suivez les activités importantes de la clinique depuis cet espace.</p>
          </div>
          <span class="welcome-icon">✚</span>
        </section>
        <section class="indicator-grid" aria-label="Indicateurs principaux">
          ${indicators.map(([label, field, detail]) => `<article class="indicator-card"><p>${label}</p><strong data-dashboard-indicator="${field}">—</strong><span data-dashboard-detail="${field}">${detail}</span></article>`).join('')}
        </section>
        <section class="panel dashboard-actions-panel"><div class="panel-heading"><h2>Accès rapides</h2></div><div class="quick-actions">${dashboardActions || '<p class="muted">Aucun raccourci n’est configuré pour ce profil.</p>'}</div></section>
      </main>
    </div>
  `;
}

// Remplace les indicateurs de maquette par les chiffres renvoyés par l'API.
// Si le serveur est indisponible, le tableau reste neutre (« — ») au lieu
// d'afficher de faux chiffres de clinique.
export async function syncDashboardFromApi(role) {
  if (!indicatorsForRole(role).length) return true;
  try {
    const data = await apiRequest('/dashboard');
    indicatorsForRole(role).forEach(([, field]) => {
      const value = data[field];
      const element = document.querySelector(`[data-dashboard-indicator="${field}"]`);
      if (element && value !== undefined && value !== null) {
        const total = Array.isArray(value) ? value.reduce((sum, item) => sum + Number(item.total || 0), 0) : value;
        element.textContent = String(total);
        document.querySelector(`[data-dashboard-detail="${field}"]`)?.replaceChildren(document.createTextNode('Mis à jour depuis le serveur'));
      }
    });
    return true;
  } catch (error) {
    console.warn('Synchronisation du tableau de bord impossible.', error);
    return false;
  }
}

// Cette fonction affiche une page provisoire en attendant le module de son responsable.
export function renderPage(user, page) {
  // Empêche l'accès à un écran simplement en modifiant le hash du navigateur.
  if (!canAccessPage(page, user.role)) page = defaultPageForRole(user.role);

  // Ces deux écrans appartiennent au pôle coordination et sont disponibles ici.
  if (page === 'utilisateurs') return renderUsersPage(user);
  if (page === 'journal') return renderJournalPage(user);
  if (['facturation', 'paiements', 'sauvegardes'].includes(page)) return renderFinancePage(user, page);
  if (page === 'pharmacie') return renderPharmaciePage(user);
  if (page === 'stocks') return renderStocksPage(user);
  if (page === 'materiel') return renderMaterielPage(user);
  if (page === 'patients') return renderPatientsPage(user);
  if (page === 'personnel') return renderPersonnelPage(user);
  if (page === 'rendez-vous') return renderRendezVousPage(user);
  if (page === 'consultations') return renderConsultationsPage(user);
  if (page === 'ordonnances') return renderOrdonnancesPage(user);

  if (page === 'dashboard') return renderDashboard(user, page);
  const [title, message] = ['Module introuvable', 'Choisissez un module dans le menu.'];
  const displayName = escapeHtml(user.name);
  const displayRole = escapeHtml(user.role);

  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">+</span> Clinique</div>
        <nav class="main-nav" aria-label="Navigation principale">${renderNavigation(page, user.role)}</nav>
        <button class="nav-link logout-link" data-action="logout">Déconnexion</button>
      </aside>
      <main class="content">
        <header class="topbar"><div><p class="eyebrow">Espace ${displayRole}</p><h1>${title}</h1></div><div class="user-chip"><span class="avatar">${displayName.charAt(0).toUpperCase()}</span><span>${displayName}</span></div></header>
        <section class="module-placeholder"><span class="module-icon">✚</span><h2>${title}</h2><p>${message}</p><a class="button button-primary" href="#dashboard">Retour au tableau de bord</a></section>
      </main>
    </div>
  `;
}
