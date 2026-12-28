import { apiRequest } from '../../services/api.js';

// Cette fonction construit l'écran d'accès de la clinique.
export function renderLogin() {
  return `
    <main class="auth-layout">
      <div class="auth-orb auth-orb-one" aria-hidden="true"></div>
      <div class="auth-orb auth-orb-two" aria-hidden="true"></div>
      <img class="auth-watermark" src="../src/assets/logo-clinique.jpg" alt="" aria-hidden="true" />

      <section class="auth-shell" aria-label="Accueil de la clinique">
        <div class="auth-hero">
          <div class="auth-brand-row">
            <div class="brand"><img class="brand-logo" src="../src/assets/logo-clinique.jpg" alt="Logo de la Clinique Docteur Touré" /><span>Clinique</span></div>
            <span class="auth-context">Portail de la clinique</span>
          </div>

          <div class="auth-hero-content">
            <p class="auth-eyebrow">Clinique Docteur Touré</p>
            <h1>La santé mieux organisée, au même endroit.</h1>
            <p class="auth-lead">Une expérience simple et humaine pour piloter les patients, les consultations, les rendez-vous et les ressources de la clinique.</p>

            <div class="auth-actions" aria-label="Actions d'accès">
              <button class="button button-primary auth-action" type="button" data-auth-view="login">Se connecter <span aria-hidden="true">→</span></button>
              <button class="button button-ghost auth-action" type="button" data-auth-view="register">Créer un compte</button>
            </div>

            <div class="auth-highlights" aria-label="Fonctionnalités principales">
              <span><strong>01</strong> Accès par rôle</span>
              <span><strong>02</strong> Données centralisées</span>
              <span><strong>03</strong> Suivi en temps réel</span>
            </div>
          </div>

          <div class="auth-visual" aria-hidden="true">
            <div class="visual-orbit visual-orbit-one"></div>
            <div class="visual-orbit visual-orbit-two"></div>
            <div class="clinic-carousel" aria-label="Découvrir la clinique">
              <article class="clinic-slide clinic-slide-team">
                <!-- Photo de la consultation : National Cancer Institute, licence Unsplash. -->
                <img class="slide-photo" src="https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?auto=format&amp;fit=crop&amp;fm=jpg&amp;q=82&amp;w=1400" alt="" fetchpriority="high" />
                <div class="slide-caption"><small>NOTRE ÉQUIPE</small><strong>Des professionnels<br />coordonnés.</strong></div>
              </article>
              <article class="clinic-slide clinic-slide-space">
                <!-- Photo d’un espace de clinique : Martha Dominguez de Gouveia, licence Unsplash. -->
                <img class="slide-photo" src="https://images.unsplash.com/photo-1519494140681-8b17d830a3e9?auto=format&amp;fit=crop&amp;fm=jpg&amp;q=82&amp;w=1400" alt="" loading="lazy" />
                <div class="slide-caption"><small>NOS ESPACES</small><strong>Des salles pensées<br />pour le soin.</strong></div>
              </article>
              <article class="clinic-slide clinic-slide-care">
                <!-- Photo de consultation : Vitaly Gariev, licence Unsplash. -->
                <img class="slide-photo" src="https://images.unsplash.com/photo-1758691462878-6edc3d3da1be?auto=format&amp;fit=crop&amp;fm=jpg&amp;q=82&amp;w=1400" alt="" loading="lazy" />
                <div class="slide-caption"><small>PARCOURS PATIENT</small><strong>Un suivi clair,<br />à chaque étape.</strong></div>
              </article>
            </div>
          </div>
        </div>

        <section class="auth-panels" aria-live="polite">
          <div class="auth-card auth-panel" data-auth-panel="login" hidden>
            <div class="auth-panel-heading">
              <div class="auth-logo-wrap">
                <img class="auth-logo" src="../src/assets/logo-clinique.jpg" alt="Logo de la Clinique Docteur Touré" />
              </div>
              <div>
                <p class="auth-eyebrow">Bon retour</p>
                <h2>Se connecter</h2>
              </div>
              <button class="auth-panel-close" type="button" data-auth-view="home" aria-label="Retour à l'accueil"><span aria-hidden="true">←</span><span>Accueil</span></button>
            </div>
            <p class="muted">Votre compte existe déjà ? Entrez vos identifiants pour retrouver l'espace associé à votre rôle.</p>
            <form id="login-form" novalidate>
              <label for="login">Identifiant</label>
              <input id="login" name="login" autocomplete="username" required aria-describedby="login-error" />
              <label for="password">Mot de passe</label>
              <div class="password-field">
                <input id="password" name="password" type="password" autocomplete="current-password" required aria-describedby="login-error" />
                <button class="password-toggle" type="button" data-password-toggle="password" aria-pressed="false">Afficher</button>
              </div>
              <p id="login-error" class="form-error" role="alert"></p>
              <button class="button button-primary" type="submit">Ouvrir mon espace <span aria-hidden="true">→</span></button>
            </form>
            <div class="auth-info-box"><strong>À retenir</strong><span>Votre rôle détermine automatiquement les modules visibles et les actions autorisées.</span></div>
          </div>

          <div class="auth-card auth-panel" data-auth-panel="register" hidden>
            <div class="auth-panel-heading">
              <div class="auth-logo-wrap auth-logo-mini">
                <img class="auth-logo" src="../src/assets/logo-clinique.jpg" alt="" />
              </div>
              <div>
                <p class="auth-eyebrow">Nouvel accès</p>
                <h2>Créer un compte</h2>
              </div>
              <button class="auth-panel-close" type="button" data-auth-view="home" aria-label="Retour à l'accueil"><span aria-hidden="true">←</span><span>Accueil</span></button>
            </div>
            <p class="muted">La création de compte est une demande d'accès. L'administrateur vérifie votre profil avant l'activation.</p>
            <form id="register-form" novalidate>
              <label for="register-name">Nom complet</label>
              <input id="register-name" name="name" autocomplete="name" required />
              <label for="register-login">Identifiant souhaité</label>
              <input id="register-login" name="login" autocomplete="username" minlength="3" required />
              <label for="register-password">Mot de passe</label>
              <div class="password-field">
                <input id="register-password" name="password" type="password" autocomplete="new-password" minlength="8" required />
                <button class="password-toggle" type="button" data-password-toggle="register-password" aria-pressed="false">Afficher</button>
              </div>
              <label for="register-role">Profil souhaité</label>
              <select id="register-role" name="role" required>
                <option value="">Choisir un profil</option>
                <option>Administrateur</option>
                <option>Médecin</option>
                <option>Personnel d’accueil</option>
                <option>Personnel financier</option>
                <option>Responsable de pharmacie</option>
              </select>
              <div class="role-explanation" id="role-explanation">Choisissez le profil qui correspond à votre responsabilité dans la clinique.</div>
              <p id="register-message" class="form-success" role="status"></p>
              <button class="button button-primary" type="submit">Envoyer la demande <span aria-hidden="true">→</span></button>
            </form>
            <div class="auth-info-box auth-info-box-soft"><strong>Après l'envoi</strong><span>Vous ne serez pas connecté immédiatement : l'administrateur vous transmettra vos identifiants après validation.</span></div>
          </div>
        </section>
      </section>
    </main>
  `;
}

// Cette fonction transmet les identifiants à l'API et ouvre la session signée.
export function bindLogin(render) {
  const form = document.querySelector('#login-form');

  // Affiche le panneau demandé sans recharger l'écran d'accueil.
  const afficherPanneau = (nom, mettreAJourHistorique = true) => {
    const vue = ['login', 'register'].includes(nom) ? nom : 'home';
    document.querySelectorAll('[data-auth-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.authPanel !== vue;
    });
    document.querySelector('.auth-layout')?.classList.toggle('auth-panel-open', vue !== 'home');

    // L'écran d'accès possède sa propre URL : le bouton précédent du navigateur
    // permet ainsi de revenir naturellement à l'accueil.
    if (mettreAJourHistorique) {
      if (vue === 'home' && window.location.hash) {
        window.history.pushState({}, '', window.location.pathname + window.location.search);
      } else if (vue !== 'home' && window.location.hash !== `#${vue}`) {
        window.history.pushState({}, '', `#${vue}`);
      }
    }

    if (vue !== 'home') {
      requestAnimationFrame(() => document.querySelector(`[data-auth-panel="${vue}"] input`)?.focus());
    }
  };

  document.querySelectorAll('[data-auth-view]').forEach((button) => {
    button.addEventListener('click', () => afficherPanneau(button.dataset.authView));
  });

  // Rend le contrôle du mot de passe explicite sans jamais modifier sa valeur.
  document.querySelectorAll('[data-password-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.querySelector(`#${button.dataset.passwordToggle}`);
      if (!input) return;
      const visible = input.type === 'text';
      input.type = visible ? 'password' : 'text';
      button.textContent = visible ? 'Afficher' : 'Masquer';
      button.setAttribute('aria-pressed', String(!visible));
    });
  });

  window.addEventListener('popstate', () => {
    afficherPanneau(window.location.hash.replace('#', ''), false);
  });
  afficherPanneau(window.location.hash.replace('#', ''), false);

  // La demande de compte est enregistrée en base puis attend la validation de l'administrateur.
  document.querySelector('#register-form')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = document.querySelector('#register-message');
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    try {
      const donnees = Object.fromEntries(new FormData(form).entries());
      const resultat = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(donnees),
      });
      message.textContent = resultat.message;
      form.reset();
    } catch (error) {
      message.textContent = error.message;
    }
  });

  // Explique le périmètre de chaque rôle au moment de la demande d'accès.
  const descriptions = {
    Administrateur: 'Gère les paramètres, le personnel, le matériel et les accès.',
    Médecin: 'Consulte les dossiers médicaux et assure le suivi des consultations.',
    'Personnel d’accueil': 'Gère les patients, les rendez-vous et l’accueil quotidien.',
    'Personnel financier': 'Suit la facturation, les paiements et les indicateurs financiers.',
    'Responsable de pharmacie': 'Suit la pharmacie, les produits, les lots et les alertes de stock.',
  };
  document.querySelector('#register-role')?.addEventListener('change', (event) => {
    const explanation = document.querySelector('#role-explanation');
    explanation.textContent = descriptions[event.target.value] || 'Choisissez le profil qui correspond à votre responsabilité dans la clinique.';
  });

  // Cette vérification évite une erreur si le formulaire n'est pas présent à l'écran.
  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const login = String(data.get('login') || '').trim().toLowerCase();
    const password = String(data.get('password') || '');
    const error = document.querySelector('#login-error');
    error.textContent = '';
    try {
      const resultat = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ login, password }),
      });
      sessionStorage.setItem('clinicToken', resultat.token);
      sessionStorage.setItem('clinicUser', JSON.stringify(resultat.user));
      window.history.replaceState({}, '', window.location.pathname + window.location.search);
      render();
    } catch (requestError) {
      error.textContent = requestError.message;
    }
  });
}
