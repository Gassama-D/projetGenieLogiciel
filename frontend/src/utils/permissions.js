// Permissions visibles dans l'interface en attendant l'authentification backend.
const rolePermissions = {
  Administrateur: [
    'finance.invoice.read', 'finance.invoice.create', 'finance.invoice.update', 'finance.invoice.delete',
    'finance.payment.read', 'finance.payment.create', 'finance.payment.cancel', 'finance.export',
    'system.backup.read', 'system.backup.create', 'system.backup.restore',
  ],
  Finance: [
    'finance.invoice.read', 'finance.invoice.create', 'finance.invoice.update',
    'finance.payment.read', 'finance.payment.create', 'finance.export', 'system.backup.read',
  ],
};

// Vérifie si un rôle possède une permission précise.
export function hasPermission(role, permission) {
  return rolePermissions[role]?.includes(permission) || false;
}
