import * as patientsService from '../services/patients.service.js';
import { validerPatient } from '../validators/patients.validator.js';

// Convertit une erreur en réponse JSON claire pour le frontend.
function repondreErreur(response, erreur) {
  if (erreur.status) return response.status(erreur.status).json({ message: erreur.message });
  console.error('Erreur patients :', erreur);
  return response.status(500).json({ message: 'Erreur interne du serveur.' });
}

// Lit l'identifiant de l'URL ; renvoie null s'il n'est pas un entier positif.
function lireId(request) {
  const id = Number(request.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function lister(request, response) {
  try {
    const resultat = await patientsService.listerPatients(request.query);
    response.json(resultat);
  } catch (erreur) {
    repondreErreur(response, erreur);
  }
}

export async function obtenir(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  try {
    return response.json(await patientsService.obtenirPatient(id));
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

export async function creer(request, response) {
  const { erreurs, donnees } = validerPatient(request.body);
  if (erreurs.length > 0) return response.status(400).json({ message: 'Données invalides.', details: erreurs });
  try {
    const patient = await patientsService.creerPatient(donnees, request.user?.id ?? null);
    return response.status(201).json(patient);
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

export async function modifier(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  const { erreurs, donnees } = validerPatient(request.body, { partiel: true });
  if (erreurs.length > 0) return response.status(400).json({ message: 'Données invalides.', details: erreurs });
  try {
    return response.json(await patientsService.modifierPatient(id, donnees, request.user?.id ?? null));
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}
