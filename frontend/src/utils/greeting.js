function tidyName(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

export function welcomeGreeting(user = {}) {
  const role = String(user.role || '').trim();
  const name = tidyName(user.name);

  if (role === 'Médecin') {
    if (!name) return 'Bonjour et bienvenue, Docteur';
    return /^(dr\.?|docteur)\s/i.test(name) ? `Bonjour et bienvenue, ${name}` : `Bonjour et bienvenue, Dr ${name}`;
  }

  const roleLabels = {
    Administrateur: 'Administrateur',
    'Directeur général': 'Directeur général',
    'Personnel d’accueil': 'Personnel d’accueil',
    Réception: 'Personnel d’accueil',
    'Responsable de pharmacie': 'Responsable de pharmacie',
    Pharmacie: 'Responsable de pharmacie',
    Finance: 'Personnel financier',
    'Personnel financier': 'Personnel financier',
  };

  if (roleLabels[role]) {
    const label = roleLabels[role];
    if (!name) return `Bonjour et bienvenue, ${label}`;
    if (name.toLocaleLowerCase('fr').startsWith(label.toLocaleLowerCase('fr'))) return `Bonjour et bienvenue, ${name}`;
    return `Bonjour et bienvenue, ${label} — ${name}`;
  }
  if (role === 'Patient') return `Bonjour et bienvenue${name ? `, ${name}` : ', Patient'}`;
  return `Bonjour et bienvenue${name ? `, ${name}` : ''}`;
}
