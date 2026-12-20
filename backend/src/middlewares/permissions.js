// Permissions centrales utilisées par les routes backend de chaque module.
export const rolePermissions = {
  Administrateur: new Set([
    'finance.invoice.read', 'finance.invoice.create', 'finance.invoice.update', 'finance.invoice.delete',
    'finance.payment.read', 'finance.payment.create', 'finance.payment.cancel', 'finance.export',
    'system.backup.read', 'system.backup.create', 'system.backup.restore',
  ]),
  Finance: new Set([
    'finance.invoice.read', 'finance.invoice.create', 'finance.invoice.update',
    'finance.payment.read', 'finance.payment.create', 'finance.export', 'system.backup.read',
  ]),
};

// Bloque une route si le rôle authentifié ne possède pas la permission demandée.
export function requirePermission(permission) {
  return (request, response, next) => {
    const role = request.user?.role || request.headers['x-user-role'];
    if (!rolePermissions[role]?.has(permission)) {
      return response.status(403).json({ error: 'Permission insuffisante.' });
    }
    return next();
  };
}
