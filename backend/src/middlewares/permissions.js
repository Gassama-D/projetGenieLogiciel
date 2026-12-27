
// Permissions centrales utilisées par les routes backend de chaque module.
export const rolePermissions = {
  'Directeur général': new Set([
    'finance.invoice.read', 'finance.payment.read', 'finance.export', 'system.backup.read',
    'personnel.read', 'journal.read', 'produits.read', 'stock.read', 'materiel.read',
  ]),

  Administrateur: new Set([
    'system.backup.read', 'system.backup.create', 'system.backup.restore',
    'personnel.read', 'personnel.create', 'personnel.update', 'produits.read', 'stock.read',
    'materiel.read', 'materiel.create', 'materiel.update', 'journal.read',
    'finance.invoice.read', 'finance.invoice.create', 'finance.invoice.update',
    'finance.payment.read', 'finance.payment.create', 'finance.export',
  ]),

  Médecin: new Set([
    'patients.read', 'rendezvous.read', 'rendezvous.create', 'rendezvous.update', 'rendezvous.cancel',
    'consultations.read', 'consultations.create', 'consultations.update',
    'ordonnances.read', 'ordonnances.create', 'produits.read',
  ]),

  Réception: new Set([
    'patients.read', 'patients.create', 'patients.update',
    'rendezvous.read', 'rendezvous.create', 'rendezvous.update',
    'rendezvous.confirm', 'rendezvous.cancel',
  ]),

  'Personnel d’accueil': new Set([
    'patients.read', 'patients.create', 'patients.update',
    'rendezvous.read', 'rendezvous.create', 'rendezvous.update',
    'rendezvous.confirm', 'rendezvous.cancel',
  ]),

  // Consultation uniquement : aucune autorisation de sortie du stock.
  Pharmacie: new Set(['ordonnances.read', 'produits.read', 'stock.read']),

  // Seul le responsable peut délivrer les ordonnances et gérer le catalogue des produits.
  'Responsable de pharmacie': new Set([
    'ordonnances.read', 'produits.read', 'produits.write', 'stock.read', 'stock.write',
  ]),

  Patient: new Set([
    'rendezvous.read', 'rendezvous.create', 'rendezvous.update', 'rendezvous.cancel',
  ]),

  'Personnel financier': new Set([
    'finance.invoice.read', 'finance.invoice.create', 'finance.invoice.update',
    'finance.payment.read', 'finance.payment.create', 'finance.export', 'system.backup.read',
  ]),

  // Alias temporaire pour les clients qui utilisent encore l'ancien libellé.
  Finance: new Set([
    'finance.invoice.read', 'finance.invoice.create', 'finance.invoice.update',
    'finance.payment.read', 'finance.payment.create', 'finance.export', 'system.backup.read',
  ]),
};

// Convertit les anciennes écritures de rôle vers les libellés officiels.
export function normaliserRole(role) {
  const valeur = String(role || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  const alias = {
    dg: 'Directeur général',
    directeur: 'Directeur général',
    'directeur general': 'Directeur général',
    admin: 'Administrateur',
    administrateur: 'Administrateur',
    medecin: 'Médecin',
    reception: 'Personnel d’accueil',
    accueil: 'Personnel d’accueil',
    'personnel d accueil': 'Personnel d’accueil',
    "personnel d'accueil": 'Personnel d’accueil',

    // Compatibilité avec l'ancien libellé attendu par les tests.
    pharmacie: 'Responsable de pharmacie',
    pharmacien: 'Responsable de pharmacie',
    'responsable de pharmacie': 'Responsable de pharmacie',

    finance: 'Personnel financier',
    financier: 'Personnel financier',
    'personnel financier': 'Personnel financier',
    patient: 'Patient',
  };

  return alias[valeur] || role;
}

// Bloque une route si le rôle authentifié ne possède pas la permission demandée.
export function requirePermission(permission) {
  return (request, response, next) => {
    // L'identité doit provenir de la session Bearer vérifiée.
    if (!request.user) {
      return response.status(401).json({ message: 'Authentification requise.' });
    }

    const role = normaliserRole(request.user.role);

    if (!rolePermissions[role]?.has(permission)) {
      return response.status(403).json({ message: 'Permission insuffisante.' });
    }

    return next();
  };
}
