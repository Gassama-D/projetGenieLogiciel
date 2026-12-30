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
            <p class="auth-lead">Des soins mieux coordonnés, un accueil attentif et un suivi plus simple pour chaque patient.</p>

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
                <!-- Photo Pexels (5452201), recadrée localement pour conserver le visage au centre. -->
                <img class="slide-photo" src="../src/assets/home-doctor-african-woman-wide.jpg" alt="" fetchpriority="high" />
                <div class="slide-caption"><small>NOTRE ÉQUIPE</small><strong>Des professionnels<br />coordonnés.</strong></div>
              </article>
              <article class="clinic-slide clinic-slide-space">
                <!-- Photo Pexels (5327863), recadrée localement autour du visage. -->
                <img class="slide-photo" src="../src/assets/home-doctor-african-man-wide.jpg" alt="" loading="lazy" />
                <div class="slide-caption"><small>SOINS DE PROXIMITÉ</small><strong>Une présence attentive,<br />à chaque visite.</strong></div>
              </article>
              <article class="clinic-slide clinic-slide-care">
                <!-- Médecin africain, Flickr, licence CC BY 2.0 : attribution dans assets/ATTRIBUTIONS.md. -->
                <img class="slide-photo" src="../src/assets/home-doctor-african-clinician-wide.jpg" alt="" loading="lazy" />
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
            <p class="muted">Entrez votre nom complet ou votre identifiant, puis votre mot de passe. Votre espace s’ouvrira selon le rôle associé à votre compte.</p>
            <form id="login-form" novalidate>
              <label for="login">Nom complet ou identifiant</label>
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
            <p class="muted">Cette page est réservée aux patients. Les demandes restent en attente jusqu’à leur validation par la clinique.</p>
            <form id="register-form" novalidate>
              <input type="hidden" name="role" value="Patient" />
              <label for="register-name">Nom complet</label>
              <input id="register-name" name="name" autocomplete="name" minlength="2" maxlength="150" required />
              <label for="register-patient-lastname">Nom</label>
              <input id="register-patient-lastname" name="patient_nom" autocomplete="family-name" maxlength="80" required />
              <label for="register-patient-firstname">Prénom</label>
              <input id="register-patient-firstname" name="patient_prenom" autocomplete="given-name" maxlength="80" required />
              <label for="register-birthdate">Date de naissance</label>
              <input id="register-birthdate" name="patient_date_naissance" type="date" />
              <label for="register-sex">Sexe</label>
              <select id="register-sex" name="patient_sexe"><option value="">Non précisé</option><option value="F">Femme</option><option value="M">Homme</option><option value="Autre">Autre</option></select>
              <label for="register-phone">Téléphone</label>
              <input id="register-phone" name="patient_telephone" type="tel" autocomplete="tel" maxlength="30" />
              <label for="register-address">Adresse</label>
              <input id="register-address" name="patient_adresse" autocomplete="street-address" maxlength="255" />
              <label for="register-login">Identifiant souhaité</label>
              <input id="register-login" name="login" autocomplete="username" minlength="3" maxlength="100" pattern="[A-Za-z0-9._-]+" autocapitalize="none" spellcheck="false" aria-describedby="register-login-help" required />
              <small id="register-login-help" class="field-help">3 à 100 caractères : lettres, chiffres, point, tiret ou tiret bas. Pas d’espace.</small>
              <label for="register-password">Mot de passe</label>
              <div class="password-field">
                <input id="register-password" name="password" type="password" autocomplete="new-password" minlength="8" required />
                <button class="password-toggle" type="button" data-password-toggle="register-password" aria-pressed="false">Afficher</button>
              </div>
              <div class="role-explanation">Profil : Patient. Les comptes du personnel sont créés par un administrateur.</div>
              <p id="register-message" class="form-message" role="status" aria-live="polite"></p>
              <button class="button button-primary" type="submit">Envoyer la demande <span aria-hidden="true">→</span></button>
            </form>
            <div class="auth-info-box auth-info-box-soft"><strong>Après l’envoi</strong><span>La demande reste en attente. Vous ne serez pas connecté tout de suite : un administrateur doit d’abord activer le compte. Les accès Administrateur et Directeur général sont créés par la coordination, pas depuis ce formulaire.</span></div>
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
    const submit = form.querySelector('button[type="submit"]');
    message.textContent = '';
    message.classList.remove('is-error', 'is-success');
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const loginInput = form.elements.login;
    loginInput.value = loginInput.value.trim().toLowerCase();
    submit.disabled = true;
    submit.dataset.originalText = submit.textContent;
    submit.textContent = 'Envoi de la demande…';
    try {
      const values = Object.fromEntries(new FormData(form).entries());
      const donnees = { name: values.name, login: values.login, password: values.password, role: 'Patient', patient: {
        nom: values.patient_nom, prenom: values.patient_prenom, date_naissance: values.patient_date_naissance,
        sexe: values.patient_sexe, telephone: values.patient_telephone, adresse: values.patient_adresse,
      } };
      const resultat = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(donnees),
      });
      message.textContent = resultat.message || 'Demande envoyée. Attendez la validation de l’administrateur avant de vous connecter.';
      message.classList.add('is-success');
      form.reset();
    } catch (error) {
      message.textContent = error.message || 'La demande n’a pas pu être envoyée. Réessayez dans quelques instants.';
      message.classList.add('is-error');
    } finally {
      submit.disabled = false;
      submit.textContent = submit.dataset.originalText || 'Envoyer la demande';
      delete submit.dataset.originalText;
    }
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
