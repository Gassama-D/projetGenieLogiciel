// L'adresse peut être fournie par `public/runtime-config.js` pour les tests
// distants. En local, on conserve automatiquement l'API du poste courant.
// Cette séparation évite de modifier le code métier lorsqu'on change de cible.
const API_HOST = window.location.hostname || 'localhost';
const API_URL = window.__CLINIC_API_URL__
  || window.localStorage?.getItem('clinicApiUrl')
  || `${window.location.protocol}//${API_HOST}:3000/api`;

// Cette fonction appelle une route de l'API et retourne sa réponse JSON.
export async function apiRequest(path, options = {}) {
  const token = sessionStorage.getItem('clinicToken');
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token && !headers.Authorization) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const details = await response.json().catch(() => null);
    const error = new Error(details?.message || 'La requête vers le serveur a échoué.');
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
