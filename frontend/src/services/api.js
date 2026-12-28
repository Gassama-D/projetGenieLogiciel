// L'adresse peut être fournie par `public/runtime-config.js` pour les tests
// distants. En local, on conserve automatiquement l'API du poste courant.
// Cette séparation évite de modifier le code métier lorsqu'on change de cible.
const browserWindow = globalThis.window ?? globalThis;
const browserLocation = browserWindow.location ?? { hostname: 'localhost', protocol: 'http:' };
const API_HOST = browserLocation.hostname || 'localhost';
const API_URL = globalThis.__CLINIC_API_URL__
  || globalThis.localStorage?.getItem('clinicApiUrl')
  || `${browserLocation.protocol}//${API_HOST}:3000/api`;

// Cette fonction appelle une route de l'API et retourne sa réponse JSON.
export async function apiRequest(path, options = {}) {
  const token = globalThis.sessionStorage?.getItem('clinicToken');
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token && !headers.Authorization) headers.Authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error('Le serveur est momentanément injoignable. Réessayez dans quelques instants.');
  }

  if (!response.ok) {
    const details = await response.json().catch(() => null);
    const error = new Error(details?.message || `Le serveur a répondu avec l’erreur HTTP ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

// Vérifie rapidement si le backend est disponible sans bloquer l'affichage.
export async function checkApiHealth() {
  try {
    return await apiRequest('/health');
  } catch {
    return null;
  }
}
