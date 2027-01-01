// Limite séparément les essais ratés par identifiant et adresse réseau.
// En production distribuée, ces compteurs devront être partagés entre instances.
const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;

const cleLogin = (request) => String(request.body?.login || '').trim().toLowerCase() || '(vide)';
const cleAdresse = (request) => request.ip || request.socket?.remoteAddress || 'inconnue';

export function limiterConnexions({ maxAttempts = DEFAULT_MAX_ATTEMPTS, windowMs = DEFAULT_WINDOW_MS } = {}) {
  const parLogin = new Map();
  const parAdresse = new Map();

  const lireActive = (compteurs, cle, maintenant) => {
    const compteur = compteurs.get(cle);
    if (compteur && maintenant - compteur.debut >= windowMs) {
      compteurs.delete(cle);
      return null;
    }
    return compteur || null;
  };

  return (request, response, next) => {
    const login = cleLogin(request);
    const adresse = cleAdresse(request);
    const maintenant = Date.now();
    const loginActif = lireActive(parLogin, login, maintenant);
    const adresseActive = lireActive(parAdresse, adresse, maintenant);
    const bloques = [loginActif, adresseActive].filter((compteur) => compteur?.echecs >= maxAttempts);
    if (bloques.length) {
      const attente = Math.max(...bloques.map((compteur) => Math.max(1, Math.ceil((windowMs - (maintenant - compteur.debut)) / 1000))));
      response.set('Retry-After', String(attente));
      return response.status(429).json({ message: 'Trop de tentatives. Réessayez dans quelques minutes.' });
    }

    response.once('finish', () => {
      if (response.statusCode === 401) {
        for (const [compteurs, cle] of [[parLogin, login], [parAdresse, adresse]]) {
          const courant = lireActive(compteurs, cle, maintenant) ?? { debut: maintenant, echecs: 0 };
          courant.echecs += 1;
          compteurs.set(cle, courant);
        }
      } else if (response.statusCode === 200) {
        // Une connexion réussie remet les deux compteurs concernés à zéro.
        parLogin.delete(login);
        parAdresse.delete(adresse);
      }
    });
    return next();
  };
}
