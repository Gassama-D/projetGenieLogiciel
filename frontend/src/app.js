import { renderLogin, bindLogin } from './modules/auth/auth.js';
import { renderPage } from './modules/dashboard/dashboard.js';

const app = document.querySelector('#app');

// Cette fonction affiche l'écran correspondant à l'état actuel de la session.
function render() {
  const user = JSON.parse(sessionStorage.getItem('clinicUser') || 'null');

  if (!user) {
    app.innerHTML = renderLogin();
    bindLogin(render);
    return;
  }

  // Le hash permet de changer de module sans recharger toute la page.
  const page = window.location.hash.replace('#', '') || 'dashboard';
  app.innerHTML = renderPage(user, page);

  // Le bouton est recréé à chaque navigation : on rattache donc son événement ici.
  document.querySelector('[data-action="logout"]')?.addEventListener('click', () => {
    sessionStorage.removeItem('clinicUser');
    window.location.hash = '';
    render();
  });
}

// Cette écoute recharge le contenu quand l'utilisateur change de module.
window.addEventListener('hashchange', render);

render();
