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

  const roleGreetings = {
    Administrateur: 'Bonjour et bienvenue, Administrateur',
    'Directeur général': 'Bonjour et bienvenue, Directeur général',
    'Personnel d’accueil': 'Bonjour et bienvenue, Personnel d’accueil',
    Réception: 'Bonjour et bienvenue, Personnel d’accueil',
    'Responsable de pharmacie': 'Bonjour et bienvenue, Responsable de pharmacie',
    Pharmacie: 'Bonjour et bienvenue, Responsable de pharmacie',
    Finance: 'Bonjour et bienvenue, Personnel financier',
    'Personnel financier': 'Bonjour et bienvenue, Personnel financier',
  };

  if (roleGreetings[role]) return roleGreetings[role];
  if (role === 'Patient') return `Bonjour et bienvenue${name ? `, ${name}` : ', Patient'}`;
  return `Bonjour et bienvenue${name ? `, ${name}` : ''}`;
}
