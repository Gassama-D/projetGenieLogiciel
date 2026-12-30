import { renderLogin, bindLogin } from './modules/auth/auth.js?v=8';
import { renderPage, syncDashboardFromApi } from './modules/dashboard/dashboard.js';
import { syncUsersFromApi } from './modules/utilisateurs/users.js';
import { syncJournalFromApi } from './modules/journal/journal.js';
import { bindFinanceInteractions, syncFinanceFromApi, syncFinanceDashboardFromApi } from './modules/finance/finance.js';
import { syncInventoryFromApi } from './modules/stocks/stock-data.js';
import { syncMaterielFromApi } from './modules/materiel/materiel-data.js';
import { defaultPageForRole } from './utils/navigation.js';

const app = document.querySelector('#app');
let pendingPageScrollTop = null;
let inventorySyncKey = '';

// Synchronise une seule fois par groupe de pages après l'affichage initial.
// Le premier rendu reste immédiat grâce au secours local, puis les données SQL remplacent l'affichage.
function synchronizeInventory(page) {
  const group = page === 'materiel' ? 'materiel' : ['pharmacie', 'stocks'].includes(page) ? 'stocks' : '';
  if (!group || inventorySyncKey === group) return;
  inventorySyncKey = group;
  const sync = group === 'materiel' ? syncMaterielFromApi() : syncInventoryFromApi();
  sync.then((changed) => {
    if (changed) render();
  }).catch((error) => {
    console.warn('Synchronisation de l’inventaire reportée.', error);
  });
}

// Met à jour l'élément actif sans recréer la sidebar déjà positionnée.
function updateNavigation(page) {
  const navigation = document.querySelector('.main-nav');
  if (!navigation) return;

  navigation.querySelectorAll('a.nav-link').forEach((link) => {
    link.classList.toggle('active', link.getAttribute('href') === `#${page}`);
  });

  const financePages = ['facturation', 'paiements', 'sauvegardes'];
  const financeGroup = navigation.querySelector('.nav-group');
  if (financeGroup) {
    const financeIsActive = financePages.includes(page);
    financeGroup.open = financeIsActive || financeGroup.open;
    financeGroup.querySelector('summary')?.classList.toggle('active', financeIsActive);
  }
}

// Cette fonction affiche l'écran correspondant à l'état actuel de la session.
function render() {
  const user = JSON.parse(sessionStorage.getItem('clinicUser') || 'null');
  // Garde la position de la sidebar pour éviter un retour visuel en haut du menu.
  const previousSidebar = document.querySelector('.sidebar');
  const sidebarScrollTop = previousSidebar?.scrollTop || 0;

  if (!user) {
    inventorySyncKey = '';
    app.innerHTML = renderLogin();
    bindLogin(render);
    return;
  }

  // Le hash permet de changer de module sans recharger toute la page.
  const page = window.location.hash.replace('#', '') || defaultPageForRole(user.role);
  const renderedPage = document.createElement('div');
  renderedPage.innerHTML = renderPage(user, page);
  const newContent = renderedPage.querySelector('.content');
  const currentContent = app.querySelector('.content');

  // La sidebar reste en place : seul le contenu central est remplacé.
  if (currentContent && newContent) {
    currentContent.replaceWith(newContent);
    updateNavigation(page);
  } else {
    app.innerHTML = renderedPage.innerHTML;
  }

  // Active les recherches et formulaires uniquement quand un écran finance est affiché.
  if (['facturation', 'paiements'].includes(page)) {
    bindFinanceInteractions();
    syncFinanceFromApi(page);
  }
  if (page === 'dashboard' && ['Finance', 'Personnel financier'].includes(user.role)) syncFinanceDashboardFromApi();
  else if (page === 'dashboard') syncDashboardFromApi(user.role);
  if (page === 'utilisateurs') syncUsersFromApi();
  if (page === 'journal') syncJournalFromApi();

  // La sidebar est recréée après chaque navigation : on restaure son défilement.
  const currentSidebar = document.querySelector('.sidebar');
  if (currentSidebar) {
    // On attend la mise en page complète pour conserver la position exacte.
    requestAnimationFrame(() => { currentSidebar.scrollTop = sidebarScrollTop; });
  }

  // Conserve aussi le défilement général si l'utilisateur consultait le bas de la page.
  if (pendingPageScrollTop !== null) {
    const pageScrollTop = pendingPageScrollTop;
    requestAnimationFrame(() => { window.scrollTo(0, pageScrollTop); });
    pendingPageScrollTop = null;
  }

  synchronizeInventory(page);

  // Le bouton est recréé à chaque navigation : on rattache donc son événement ici.
  document.querySelector('[data-action="logout"]')?.addEventListener('click', () => {
    sessionStorage.removeItem('clinicUser');
    sessionStorage.removeItem('clinicToken');
    window.location.hash = '';
    render();
  });
}

// Navigue entre les modules sans laisser le navigateur déplacer la page.
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;

  event.preventDefault();
  const destination = link.getAttribute('href');
  pendingPageScrollTop = window.scrollY;
  if (window.location.hash !== destination) {
    window.history.pushState({}, '', destination);
  }
  render();
});

// Les boutons précédent et suivant du navigateur doivent aussi reconstruire le module.
window.addEventListener('popstate', render);

render();
