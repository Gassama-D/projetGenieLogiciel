import * as ordonnancesService from '../services/ordonnances.service.js';
import { validerOrdonnance } from '../validators/ordonnances.validator.js';

// Convertit une erreur en réponse JSON claire pour le frontend.
function repondreErreur(response, erreur) {
  if (erreur.status) return response.status(erreur.status).json({ message: erreur.message });
  console.error('Erreur ordonnances :', erreur);
  return response.status(500).json({ message: 'Erreur interne du serveur.' });
}

// Lit l'identifiant de l'URL ; renvoie null s'il n'est pas un entier positif.
function lireId(request) {
  const id = Number(request.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Identifiant de l'utilisateur connecté (fourni par la session signée).
function utilisateurConnecte(request) {
  return request.user?.id ?? null;
}

// Portée d'accès issue de la session : un médecin ne voit que ses propres ordonnances.
// Un compte médecin sans fiche liée reçoit -1, qui ne correspond à rien.
function portee(request) {
  if (request.user?.role === 'Médecin') return { medecinId: request.user.medecinId ?? -1 };
  return {};
}

export async function lister(request, response) {
  try {
    response.json(await ordonnancesService.listerOrdonnances(request.query, portee(request)));
  } catch (erreur) {
    repondreErreur(response, erreur);
  }
}

export async function obtenir(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  try {
    return response.json(await ordonnancesService.obtenirOrdonnance(id, portee(request)));
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

export async function creer(request, response) {
  const { erreurs, donnees } = validerOrdonnance(request.body);
  if (erreurs.length > 0) return response.status(400).json({ message: 'Données invalides.', details: erreurs });
  try {
    const ordonnance = await ordonnancesService.creerOrdonnance(donnees, utilisateurConnecte(request), portee(request));
    return response.status(201).json(ordonnance);
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}