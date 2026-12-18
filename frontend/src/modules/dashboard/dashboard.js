const indicators = [
  ['Patients', '248', '↑ 12% ce mois'],
  ['Rendez-vous du jour', '32', '8 en attente'],
  ['Consultations', '184', '↑ 8% ce mois'],
  ['Stock à surveiller', '7', 'Produits concernés'],
];

// Cette fonction construit le tableau de bord principal.
export function renderDashboard(user, page = 'dashboard') {
  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">+</span> Clinique</div>
        <nav class="main-nav" aria-label="Navigation principale">
          <a class="nav-link ${page === 'dashboard' ? 'active' : ''}" href="#dashboard">Tableau de bord</a>
          <a class="nav-link ${page === 'patients' ? 'active' : ''}" href="#patients">Patients</a>
          <a class="nav-link ${page === 'consultations' ? 'active' : ''}" href="#consultations">Consultations</a>
          <a class="nav-link ${page === 'rendez-vous' ? 'active' : ''}" href="#rendez-vous">Rendez-vous</a>
          <a class="nav-link ${page === 'pharmacie' ? 'active' : ''}" href="#pharmacie">Pharmacie et stocks</a>
          <a class="nav-link ${page === 'facturation' ? 'active' : ''}" href="#facturation">Facturation</a>
        </nav>
        <button class="nav-link logout-link" data-action="logout">Déconnexion</button>
      </aside>
      <main class="content">
        <header class="topbar">
          <div>
            <p class="eyebrow">Espace ${user.role}</p>
            <h1>Tableau de bord</h1>
          </div>
          <div class="user-chip"><span class="avatar">${user.name.charAt(0)}</span><span>${user.name}</span></div>
        </header>
        <section class="welcome-card">
          <div>
            <p class="eyebrow">Aujourd'hui</p>
            <h2>Bienvenue, ${user.name}</h2>
            <p>Suivez les activités importantes de la clinique depuis cet espace.</p>
          </div>
          <span class="welcome-icon">✚</span>
        </section>
        <section class="indicator-grid" aria-label="Indicateurs principaux">
          ${indicators.map(([label, value, detail]) => `<article class="indicator-card"><p>${label}</p><strong>${value}</strong><span>${detail}</span></article>`).join('')}
        </section>
        <section class="dashboard-grid">
          <article class="panel"><div class="panel-heading"><h2>Prochains rendez-vous</h2><a href="#rendez-vous">Voir tout</a></div><div class="appointment"><span class="time">09:00</span><div><strong>Consultation générale</strong><span>Amadou Bah · Dr. Camara</span></div><span class="status status-green">Confirmé</span></div><div class="appointment"><span class="time">10:30</span><div><strong>Suivi médical</strong><span>Fatoumata Diallo · Dr. Keita</span></div><span class="status status-blue">En attente</span></div><div class="appointment"><span class="time">14:00</span><div><strong>Consultation générale</strong><span>Mamadou Sylla · Dr. Camara</span></div><span class="status status-green">Confirmé</span></div></article>
          <article class="panel"><div class="panel-heading"><h2>Alertes de stock</h2><a href="#stocks">Gérer</a></div><div class="stock-alert"><span>Paracétamol 500 mg</span><strong>12 unités</strong></div><div class="stock-alert"><span>Gants médicaux</span><strong>18 unités</strong></div><div class="stock-alert"><span>Seringues 5 ml</span><strong>9 unités</strong></div></article>
        </section>
      </main>
    </div>
  `;
}

// Cette fonction affiche une page provisoire en attendant le module de son responsable.
export function renderPage(user, page) {
  const pages = {
    patients: ['Patients', 'La gestion des patients sera intégrée par le pôle frontend patients.'],
    consultations: ['Consultations', 'La gestion des consultations sera intégrée avec le backend.'],
    'rendez-vous': ['Rendez-vous', 'La gestion des rendez-vous sera ajoutée par le pôle concerné.'],
    pharmacie: ['Pharmacie et stocks', 'La pharmacie et les stocks seront ajoutés par le pôle gestion.'],
    facturation: ['Facturation', 'La facturation et les paiements seront ajoutés par le pôle gestion.'],
  };

  if (page === 'dashboard') return renderDashboard(user, page);
  const [title, message] = pages[page] || ['Module introuvable', 'Choisissez un module dans le menu.'];

  return `
    <div class="app-shell">
      <aside class="sidebar">
        <div class="brand"><span class="brand-mark">+</span> Clinique</div>
        <nav class="main-nav" aria-label="Navigation principale">
          <a class="nav-link" href="#dashboard">Tableau de bord</a>
          <a class="nav-link ${page === 'patients' ? 'active' : ''}" href="#patients">Patients</a>
          <a class="nav-link ${page === 'consultations' ? 'active' : ''}" href="#consultations">Consultations</a>
          <a class="nav-link ${page === 'rendez-vous' ? 'active' : ''}" href="#rendez-vous">Rendez-vous</a>
          <a class="nav-link ${page === 'pharmacie' ? 'active' : ''}" href="#pharmacie">Pharmacie et stocks</a>
          <a class="nav-link ${page === 'facturation' ? 'active' : ''}" href="#facturation">Facturation</a>
        </nav>
        <button class="nav-link logout-link" data-action="logout">Déconnexion</button>
      </aside>
      <main class="content">
        <header class="topbar"><div><p class="eyebrow">Espace ${user.role}</p><h1>${title}</h1></div><div class="user-chip"><span class="avatar">${user.name.charAt(0)}</span><span>${user.name}</span></div></header>
        <section class="module-placeholder"><span class="module-icon">✚</span><h2>${title}</h2><p>${message}</p><a class="button button-primary" href="#dashboard">Retour au tableau de bord</a></section>
      </main>
    </div>
  `;
}
