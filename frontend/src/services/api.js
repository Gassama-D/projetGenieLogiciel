const API_URL = 'http://localhost:3000/api';

// Cette fonction appelle une route de l'API et retourne sa réponse JSON.
export async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  if (!response.ok) throw new Error('La requête vers le serveur a échoué.');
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
