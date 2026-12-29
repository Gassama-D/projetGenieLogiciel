import * as service from '../services/facturation.service.js';
import { validerFacture, entierPositif } from '../validators/facturation.validator.js';

// Gère les erreurs et vérifie l'identifiant de l'URL pour toutes les routes finance.
export const gerer = (action, status = 200) => async (request, response) => {
  try {
    if (request.params.id !== undefined && !entierPositif(request.params.id)) {
      return response.status(400).json({ message: 'Identifiant invalide.' });
    }
    return response.status(status).json(await action(request, Number(request.params.id), request.user?.id ?? null));
  } catch (erreur) {
    if (erreur.status) return response.status(erreur.status).json({ message: erreur.message, details: erreur.details });
    console.error('Erreur finance :', erreur);
    return response.status(500).json({ message: 'Erreur interne du serveur.' });
  }
};

export function verifier({ erreurs, donnees }) {
  if (erreurs.length) throw Object.assign(new Error('Données invalides.'), { status: 400, details: erreurs });
  return donnees;
}

export const lister = gerer((req) => service.listerFactures(req.query));
export const rechercherPatients = gerer((req) => service.rechercherPatientsFacturation(req.query));
export const rechercherProduits = gerer((req) => service.rechercherProduitsFacturation(req.query));
export const obtenir = gerer((req, id) => service.obtenirFacture(id));
export const creer = gerer((req, id, user) => service.creerFacture(verifier(validerFacture(req.body)), user), 201);
export const modifier = gerer((req, id, user) =>
  service.modifierFacture(id, verifier(validerFacture(req.body, { partiel: true })), user));
