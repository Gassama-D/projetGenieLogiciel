// Profils temporaires utilisés uniquement pour présenter l'interface en local.
const demoUsers = [
  { login: 'admin', password: 'demo1234', name: 'Administrateur', role: 'Administrateur' },
  { login: 'dg', password: 'demo1234', name: 'Direction générale', role: 'Directeur général' },
  { login: 'medecin', password: 'demo1234', name: 'Dr Mohamed Condé', role: 'Médecin', medecinId: 1 },
  { login: 'reception', password: 'demo1234', name: 'Personnel d’accueil', role: 'Personnel d’accueil' },
  { login: 'finance', password: 'demo1234', name: 'Personnel financier', role: 'Personnel financier' },
  { login: 'pharmacie', password: 'demo1234', name: 'Responsable de pharmacie', role: 'Responsable de pharmacie' },
  { login: 'patient', password: 'demo1234', name: 'Mariama Diallo', role: 'Patient', patientId: 1 },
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
        <div class="auth-logo-wrap">
          <img class="auth-logo" src="../src/assets/logo-clinique.jpg" alt="Logo de la Clinique Docteur Touré" />
        </div>
        <h2>Connexion</h2>
        <p class="muted">Utilisez un profil de démonstration pour découvrir l'interface.</p>
        <form id="login-form" novalidate>
          <label for="login">Identifiant</label>
          <input id="login" name="login" autocomplete="username" required aria-describedby="login-error" />
          <label for="password">Mot de passe</label>
          <input id="password" name="password" type="password" autocomplete="current-password" required aria-describedby="login-error" />
          <p id="login-error" class="form-error" role="alert"></p>
          <button class="button button-primary" type="submit">Se connecter</button>
        </form>
        <p class="demo-hint">Démo : admin, dg, medecin, reception, pharmacie, finance ou patient / demo1234</p>
      </section>
    </main>
  `;
}

// Cette fonction vérifie le profil de démonstration saisi par l'utilisateur.
export function bindLogin(render) {
  const form = document.querySelector('#login-form');

  // Cette vérification évite une erreur si le formulaire n'est pas présent à l'écran.
  if (!form) return;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const login = String(data.get('login') || '').trim().toLowerCase();
    const password = String(data.get('password') || '');
    const user = demoUsers.find((item) => item.login === login && item.password === password);
    const error = document.querySelector('#login-error');

    if (!user) {
      error.textContent = 'Identifiant ou mot de passe incorrect.';
      return;
    }

    // On conserve seulement les informations nécessaires à l'affichage de la session.
    const sessionUser = {
      name: user.name,
      role: user.role,
      login: user.login,
      medecinId: user.medecinId ?? null,
      patientId: user.patientId ?? null,
    };
    sessionStorage.setItem('clinicUser', JSON.stringify(sessionUser));
    render();
  });
}
