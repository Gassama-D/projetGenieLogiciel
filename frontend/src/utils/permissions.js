// Permissions d'affichage en attendant l'authentification backend définitive.
const rolePermissions = {
  'Directeur général': [
    'finance.invoice.read', 'finance.payment.read', 'finance.export', 'system.backup.read',
  ],
  Administrateur: [
    'system.backup.read', 'system.backup.create', 'system.backup.restore',
    'finance.invoice.read', 'finance.invoice.create', 'finance.invoice.update',
    'finance.payment.read', 'finance.payment.create', 'finance.export',
  ],
  'Personnel financier': [
    'finance.invoice.read', 'finance.invoice.create', 'finance.invoice.update',
    'finance.payment.read', 'finance.payment.create', 'finance.export', 'system.backup.read',
  ],
};

// Vérifie si un rôle possède une permission précise.
export function hasPermission(role, permission) {
  return rolePermissions[role]?.includes(permission) || false;
}
