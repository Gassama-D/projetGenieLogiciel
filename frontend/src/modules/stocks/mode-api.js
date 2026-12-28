// Mode de fonctionnement des pages pharmacie, stocks et matériel.
// - Mode API (localStorage.clinicApi = '1') : les données viennent UNIQUEMENT du serveur.
//   Si le serveur répond par une erreur (401, 403, 500...) ou est injoignable, on affiche l'erreur :
//   jamais de données de démonstration, jamais d'écriture simulée en local.
// - Mode démonstration (clinicApi absent) : données locales, sans serveur.
export function apiMode() {
  try {
    return globalThis.localStorage?.getItem('clinicApi') === '1';
  } catch {
    return false;
  }
}

// Transforme une erreur de l'API en message lisible pour l'utilisateur.
export function describeApiError(error) {
  const status = Number(error?.status);
  if (status === 401) return 'Session expirée ou non connectée (erreur 401). Reconnectez-vous pour voir les données du serveur.';
  if (status === 403) return 'Accès refusé (erreur 403) : votre rôle n’a pas le droit de consulter ces données.';
  if (status >= 500) return 'Le serveur a rencontré une erreur (erreur ' + status + '). Les données ne peuvent pas être affichées pour le moment.';
  if (status) return `Le serveur a refusé la demande (erreur ${status}) : ${error.message}`;
  return 'Le serveur est injoignable. Aucune donnée n’est affichée et aucune modification n’est possible.';
}
