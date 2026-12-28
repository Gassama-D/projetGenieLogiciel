// Décrit les écrans accessibles à chaque rôle de l'application.
// Cette règle reste alignée avec la matrice métier du cahier des charges.
const navigationItems = [
  { page: 'dashboard', label: 'Tableau de bord', roles: ['all'], hiddenRoles: ['Personnel d’accueil', 'Réception'] },
  { page: 'utilisateurs', label: 'Utilisateurs', roles: ['Administrateur'] },
  { page: 'journal', label: 'Journal', roles: ['Directeur général', 'Administrateur'] },
  { page: 'patients', label: 'Patients', roles: ['Directeur général', 'Médecin', 'Réception', 'Personnel d’accueil'] },
  { page: 'personnel', label: 'Personnel', roles: ['Directeur général', 'Administrateur'] },
  { page: 'consultations', label: 'Consultations', roles: ['Directeur général', 'Médecin'] },
  { page: 'rendez-vous', label: 'Rendez-vous', roles: ['Directeur général', 'Médecin', 'Réception', 'Personnel d’accueil', 'Patient'] },
  { page: 'ordonnances', label: 'Ordonnances', roles: ['Médecin', 'Responsable de pharmacie', 'Pharmacie'] },
  { page: 'pharmacie', label: 'Pharmacie et stocks', roles: ['Directeur général', 'Responsable de pharmacie', 'Pharmacie'] },
  { page: 'stocks', label: 'Stocks', roles: ['Directeur général', 'Responsable de pharmacie', 'Pharmacie'] },
  { page: 'materiel', label: 'Matériel', roles: ['Directeur général', 'Administrateur'] },
  {
    label: 'Finance',
    roles: ['Directeur général', 'Administrateur', 'Finance', 'Personnel financier'],
    children: [
      { page: 'facturation', label: 'Facturation' },
      { page: 'paiements', label: 'Paiements' },
      { page: 'sauvegardes', label: 'Sauvegardes', roles: ['Directeur général', 'Administrateur'] },
    ],
  },
];

// Construit le menu uniquement avec les entrées autorisées pour le rôle courant.
export function renderNavigation(currentPage, role) {
  const homePage = defaultPageForRole(role);
  const homeLink = `<a class="nav-link ${homePage === currentPage ? 'active' : ''}" href="#${homePage}">Accueil</a>`;
  return homeLink + navigationItems
    .filter((item) => !item.hiddenRoles?.includes(role) && (item.roles.includes('all') || item.roles.includes(role)))
    .map((item) => {
      if (!item.children) {
        return `<a class="nav-link ${item.page === currentPage ? 'active' : ''}" href="#${item.page}">${item.label}</a>`;
      }

      const children = item.children
        .filter((child) => !child.roles || child.roles.includes(role))
        .map((child) => `<a class="nav-link nav-sublink ${child.page === currentPage ? 'active' : ''}" href="#${child.page}">${child.label}</a>`)
        .join('');
      if (!children) return '';

      const hasActiveChild = item.children.some((child) => child.page === currentPage);

      return `<details class="nav-group" ${hasActiveChild ? 'open' : ''}><summary class="nav-link nav-group-summary ${hasActiveChild ? 'active' : ''}">${item.label}<span aria-hidden="true">⌄</span></summary><div class="nav-subnav">${children}</div></details>`;
    })
    .join('');
}

// Vérifie aussi les accès quand une personne saisit directement une URL interne.
export function canAccessPage(page, role) {
  const item = navigationItems.find((entry) => entry.page === page);
  if (item) return !item.hiddenRoles?.includes(role) && (item.roles.includes('all') || item.roles.includes(role));

  const group = navigationItems.find((entry) => entry.children?.some((child) => child.page === page));
  const child = group?.children?.find((entry) => entry.page === page);
  return Boolean(child && (!child.roles || child.roles.includes(role)) && group.roles.includes(role));
}

// L'accueil commence directement par les patients : son cahier des charges
// ne prévoit pas de tableau de bord opérationnel.
export function defaultPageForRole(role) {
  return ['Personnel d’accueil', 'Réception'].includes(role) ? 'patients' : 'dashboard';
}
