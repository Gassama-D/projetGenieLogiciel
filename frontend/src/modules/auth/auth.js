const demoUsers = [
  { login: 'admin', password: 'demo1234', name: 'Administrateur', role: 'Administrateur' },
  { login: 'medecin', password: 'demo1234', name: 'Dr. Médecin', role: 'Médecin' },
  { login: 'reception', password: 'demo1234', name: 'Agent de réception', role: 'Réception' },
];

// Cette fonction construit l'écran de connexion de démonstration.
export function renderLogin() {
  return `
    <main class="auth-layout">
      <section class="auth-presentation">
        <div class="brand"><span class="brand-mark">+</span> Clinique</div>
        <h1>Gestion simple et sécurisée de votre clinique</h1>
        <p>Centralisez les patients, consultations, rendez-vous, stocks et paiements.</p>
        <ul class="feature-list">
          <li>Accès adapté à chaque rôle</li>
          <li>Dossiers médicaux protégés</li>
          <li>Tableau de bord clair</li>
        </ul>
      </section>
      <section class="auth-card">
        <h2>Connexion</h2>
        <p class="muted">Utilisez un profil de démonstration pour découvrir l'interface.</p>
        <form id="login-form" novalidate>
          <label for="login">Identifiant</label>
          <input id="login" name="login" autocomplete="username" required />
          <label for="password">Mot de passe</label>
          <input id="password" name="password" type="password" autocomplete="current-password" required />
          <p id="login-error" class="form-error" role="alert"></p>
          <button class="button button-primary" type="submit">Se connecter</button>
        </form>
        <p class="demo-hint">Démo : admin / demo1234</p>
      </section>
    </main>
  `;
}

// Cette fonction vérifie le profil de démonstration saisi par l'utilisateur.
export function bindLogin(render) {
  const form = document.querySelector('#login-form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const user = demoUsers.find((item) => item.login === data.get('login') && item.password === data.get('password'));
    const error = document.querySelector('#login-error');

    if (!user) {
      error.textContent = 'Identifiant ou mot de passe incorrect.';
      return;
    }

    sessionStorage.setItem('clinicUser', JSON.stringify(user));
    render();
  });
}
