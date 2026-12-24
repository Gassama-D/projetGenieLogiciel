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

const indicators = [
  ['Patients', '—', 'Données du serveur'],
  ['Rendez-vous du jour', '—', 'Données du serveur'],
  ['Consultations', '—', 'Données du serveur'],
  ['Stock à surveiller', '—', 'Données du serveur'],
];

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
  const avatarLetter = displayName.charAt(0).toUpperCase();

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
            <h2>Bienvenue, ${displayName}</h2>
            <p>Suivez les activités importantes de la clinique depuis cet espace.</p>
          </div>
          <span class="welcome-icon">✚</span>
        </section>
        <section class="indicator-grid" aria-label="Indicateurs principaux">
          ${indicators.map(([label, value, detail], index) => `<article class="indicator-card"><p>${label}</p><strong data-dashboard-indicator="${index}">${value}</strong><span data-dashboard-detail="${index}">${detail}</span></article>`).join('')}
        </section>
        <section class="dashboard-grid">
          <article class="panel"><div class="panel-heading"><h2>Prochains rendez-vous</h2><a href="#rendez-vous">Voir tout</a></div><div class="appointment"><span class="time">09:00</span><div><strong>Consultation générale</strong><span>Amadou Bah · Dr. Camara</span></div><span class="status status-green">Confirmé</span></div><div class="appointment"><span class="time">10:30</span><div><strong>Suivi médical</strong><span>Fatoumata Diallo · Dr. Keita</span></div><span class="status status-blue">En attente</span></div><div class="appointment"><span class="time">14:00</span><div><strong>Consultation générale</strong><span>Mamadou Sylla · Dr. Camara</span></div><span class="status status-green">Confirmé</span></div></article>
          <article class="panel"><div class="panel-heading"><h2>Alertes de stock</h2><a href="#stocks">Gérer</a></div><div class="stock-alert"><span>Paracétamol 500 mg</span><strong>12 unités</strong></div><div class="stock-alert"><span>Gants médicaux</span><strong>18 unités</strong></div><div class="stock-alert"><span>Seringues 5 ml</span><strong>9 unités</strong></div></article>
        </section>
      </main>
    </div>
  `;
}

// Remplace les indicateurs de maquette par les chiffres renvoyés par l'API.
// Si le serveur est indisponible, le tableau reste neutre (« — ») au lieu
// d'afficher de faux chiffres de clinique.
export async function syncDashboardFromApi() {
  try {
    const data = await apiRequest('/dashboard');
    const values = [data.patients, data.rendez_vous, data.consultations, data.stocks_faibles];
    values.forEach((value, index) => {
      const element = document.querySelector(`[data-dashboard-indicator="${index}"]`);
      if (element && value !== undefined && value !== null) {
        if (Array.isArray(value)) {
          element.textContent = value.reduce((total, item) => total + Number(item.total || 0), 0);
        } else {
          element.textContent = value;
        }
        document.querySelector(`[data-dashboard-detail="${index}"]`)?.replaceChildren(document.createTextNode('Données actualisées'));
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
