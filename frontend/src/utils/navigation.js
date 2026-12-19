// Les droits seront fournis par l'API plus tard ; cette règle protège déjà l'interface.
const navigationItems = [
  { page: 'dashboard', label: 'Tableau de bord', roles: ['all'] },
  { page: 'utilisateurs', label: 'Utilisateurs', roles: ['Administrateur'] },
  { page: 'journal', label: 'Journal', roles: ['Administrateur'] },
  { page: 'patients', label: 'Patients', roles: ['all'] },
  { page: 'consultations', label: 'Consultations', roles: ['Administrateur', 'Médecin'] },
  { page: 'rendez-vous', label: 'Rendez-vous', roles: ['Administrateur', 'Médecin', 'Réception'] },
  { page: 'pharmacie', label: 'Pharmacie et stocks', roles: ['Administrateur', 'Pharmacie'] },
  { page: 'facturation', label: 'Facturation', roles: ['Administrateur', 'Finance'] },
];

// Construit le menu selon le rôle de la personne connectée.
export function renderNavigation(currentPage, role) {
  return navigationItems
    .filter((item) => item.roles.includes('all') || item.roles.includes(role))
    .map((item) => `<a class="nav-link ${item.page === currentPage ? 'active' : ''}" href="#${item.page}">${item.label}</a>`)
    .join('');
}

// Vérifie aussi les accès quand une personne saisit directement une URL interne.
export function canAccessPage(page, role) {
  const item = navigationItems.find((entry) => entry.page === page);
  return Boolean(item && (item.roles.includes('all') || item.roles.includes(role)));
}
