import { delivrerOrdonnance } from '../services/delivrance.service.js';

// Délivre une ordonnance : toutes les lignes sortent du stock, ou aucune.
export async function delivrer(request, response) {
  const id = Number(request.params.id);
  if (!Number.isInteger(id) || id <= 0) return response.status(400).json({ message: 'Identifiant invalide.' });
  try {
    return response.json(await delivrerOrdonnance(id, request.user || {}));
  } catch (erreur) {
    if (erreur.status) return response.status(erreur.status).json({ message: erreur.message });
    console.error('Erreur délivrance :', erreur);
    return response.status(500).json({ message: 'Erreur interne du serveur.' });
  }
}
