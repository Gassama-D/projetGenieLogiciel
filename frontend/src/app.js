import { renderLogin, bindLogin } from './modules/auth/auth.js?v=6';
import { renderPage } from './modules/dashboard/dashboard.js';
import { bindFinanceInteractions } from './modules/finance/finance.js';

const app = document.querySelector('#app');
let pendingPageScrollTop = null;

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
    app.innerHTML = renderLogin();
    bindLogin(render);
    return;
  }

  // Le hash permet de changer de module sans recharger toute la page.
  const page = window.location.hash.replace('#', '') || 'dashboard';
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
  if (['facturation', 'paiements'].includes(page)) bindFinanceInteractions();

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
