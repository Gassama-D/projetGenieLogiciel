import { renderLogin, bindLogin } from './modules/auth/auth.js';
import { renderPage } from './modules/dashboard/dashboard.js';

const app = document.querySelector('#app');

// Cette fonction affiche l'écran adapté à l'état de connexion.
function render() {
  const user = JSON.parse(sessionStorage.getItem('clinicUser') || 'null');

  if (!user) {
    app.innerHTML = renderLogin();
    bindLogin(render);
    return;
  }

  const page = window.location.hash.replace('#', '') || 'dashboard';
  app.innerHTML = renderPage(user, page);
  document.querySelector('[data-action="logout"]').addEventListener('click', () => {
    sessionStorage.removeItem('clinicUser');
    render();
  });
}

// Cette écoute recharge le contenu quand l'utilisateur change de module.
window.addEventListener('hashchange', render);

render();
