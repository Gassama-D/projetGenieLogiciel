// Les droits seront fournis par l'API plus tard ; cette règle protège déjà l'interface.
const navigationItems = [
  { page: 'dashboard', label: 'Tableau de bord', roles: ['all'] },
  { page: 'utilisateurs', label: 'Utilisateurs', roles: ['Administrateur'] },
  { page: 'journal', label: 'Journal', roles: ['Administrateur'] },
  { page: 'patients', label: 'Patients', roles: ['Administrateur', 'Médecin', 'Réception'] },
  { page: 'consultations', label: 'Consultations', roles: ['Administrateur', 'Médecin'] },
  { page: 'rendez-vous', label: 'Rendez-vous', roles: ['Administrateur', 'Médecin', 'Réception'] },
  { page: 'pharmacie', label: 'Pharmacie et stocks', roles: ['Administrateur', 'Pharmacie'] },
  { page: 'stocks', label: 'Stocks', roles: ['Administrateur', 'Pharmacie'] },
  { page: 'materiel', label: 'Matériel', roles: ['Administrateur', 'Pharmacie'] },
  {
    label: 'Finance',
    roles: ['Administrateur', 'Finance'],
    children: [
      { page: 'facturation', label: 'Facturation' },
      { page: 'paiements', label: 'Paiements' },
      { page: 'sauvegardes', label: 'Sauvegardes' },
    ],
  },
];

// Construit le menu selon le rôle de la personne connectée.
export function renderNavigation(currentPage, role) {
  return navigationItems
    .filter((item) => item.roles.includes('all') || item.roles.includes(role))
    .map((item) => {
      if (!item.children) {
        return `<a class="nav-link ${item.page === currentPage ? 'active' : ''}" href="#${item.page}">${item.label}</a>`;
      }

      const hasActiveChild = item.children.some((child) => child.page === currentPage);
      const children = item.children
        .map((child) => `<a class="nav-link nav-sublink ${child.page === currentPage ? 'active' : ''}" href="#${child.page}">${child.label}</a>`)
        .join('');

      return `<details class="nav-group" ${hasActiveChild ? 'open' : ''}><summary class="nav-link nav-group-summary ${hasActiveChild ? 'active' : ''}">${item.label}<span aria-hidden="true">⌄</span></summary><div class="nav-subnav">${children}</div></details>`;
    })
    .join('');
}

// Vérifie aussi les accès quand une personne saisit directement une URL interne.
export function canAccessPage(page, role) {
  const item = navigationItems.find((entry) => entry.page === page);
  if (item) return item.roles.includes('all') || item.roles.includes(role);

  const child = navigationItems.flatMap((entry) => entry.children || []).find((entry) => entry.page === page);
  return Boolean(child && navigationItems.find((entry) => entry.children?.includes(child))?.roles.includes(role));
}
