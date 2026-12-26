// Limite les essais de connexion ratés par identifiant et adresse réseau.
// La mémoire locale suffit pour le serveur de recette ; en production
// distribuée, cette table devra être remplacée par un stockage partagé.
const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;

const cleConnexion = (request) => {
  const login = String(request.body?.login || '').trim().toLowerCase() || '(vide)';
  const adresse = request.ip || request.socket?.remoteAddress || 'inconnue';
  return `${adresse}:${login}`;
};

export function limiterConnexions({ maxAttempts = DEFAULT_MAX_ATTEMPTS, windowMs = DEFAULT_WINDOW_MS } = {}) {
  const tentatives = new Map();

  return (request, response, next) => {
    const cle = cleConnexion(request);
    const maintenant = Date.now();
    const precedente = tentatives.get(cle);
    if (precedente && maintenant - precedente.debut >= windowMs) tentatives.delete(cle);

    const active = tentatives.get(cle);
    if (active && active.echecs >= maxAttempts) {
      const attente = Math.max(1, Math.ceil((windowMs - (maintenant - active.debut)) / 1000));
      response.set('Retry-After', String(attente));
      return response.status(429).json({ message: 'Trop de tentatives. Réessayez dans quelques minutes.' });
    }

    response.once('finish', () => {
      if (response.statusCode === 401) {
        const courant = tentatives.get(cle) ?? { debut: maintenant, echecs: 0 };
        courant.echecs += 1;
        tentatives.set(cle, courant);
      } else if (response.statusCode === 200) {
        // Une connexion réussie remet le compteur à zéro.
        tentatives.delete(cle);
      }
    });
    return next();
  };
}
