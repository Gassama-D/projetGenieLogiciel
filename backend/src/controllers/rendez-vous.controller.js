import * as rendezVousService from '../services/rendez-vous.service.js';
import { validerAnnulation, validerRendezVous } from '../validators/rendez-vous.validator.js';

// Convertit une erreur en réponse JSON claire pour le frontend.
function repondreErreur(response, erreur) {
  if (erreur.status) return response.status(erreur.status).json({ message: erreur.message });
  console.error('Erreur rendez-vous :', erreur);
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

export async function lister(request, response) {
  try {
    response.json(await rendezVousService.listerRendezVous(request.query, request.user || {}));
  } catch (erreur) {
    repondreErreur(response, erreur);
  }
}

export async function obtenir(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  try {
    return response.json(await rendezVousService.obtenirRendezVous(id, request.user || {}));
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

export async function creer(request, response) {
  const { erreurs, donnees } = validerRendezVous(request.body);
  if (erreurs.length > 0) return response.status(400).json({ message: 'Données invalides.', details: erreurs });
  try {
    const rendezVous = await rendezVousService.creerRendezVous(donnees, utilisateurConnecte(request), request.user || {});
    return response.status(201).json(rendezVous);
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

export async function modifier(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  const { erreurs, donnees } = validerRendezVous(request.body, { partiel: true });
  if (erreurs.length > 0) return response.status(400).json({ message: 'Données invalides.', details: erreurs });
  try {
    return response.json(
      await rendezVousService.modifierRendezVous(id, donnees, utilisateurConnecte(request), request.user || {}),
    );
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

export async function confirmer(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  try {
    return response.json(
      await rendezVousService.confirmerRendezVous(id, utilisateurConnecte(request), request.user || {}),
    );
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

export async function annuler(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  const { erreurs, donnees } = validerAnnulation(request.body);
  if (erreurs.length > 0) return response.status(400).json({ message: 'Données invalides.', details: erreurs });
  try {
    return response.json(
      await rendezVousService.annulerRendezVous(
        id,
        donnees.motif_annulation,
        utilisateurConnecte(request),
        request.user || {},
      ),
    );
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

// Un patient demande l'annulation de son rendez-vous confirmé.
export async function demanderAnnulation(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  const { erreurs, donnees } = validerAnnulation(request.body);
  if (erreurs.length > 0) return response.status(400).json({ message: 'Données invalides.', details: erreurs });
  try {
    return response.json(
      await rendezVousService.demanderAnnulationRendezVous(
        id,
        donnees.motif_annulation,
        utilisateurConnecte(request),
        request.user || {},
      ),
    );
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

// La réception valide la demande d'annulation.
export async function accepterAnnulation(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  try {
    return response.json(
      await rendezVousService.validerAnnulationRendezVous(id, utilisateurConnecte(request), request.user || {}),
    );
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

// La réception refuse la demande d'annulation (motif de refus facultatif).
export async function refuserAnnulation(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  const motif = String(request.body?.motif ?? '').trim().slice(0, 200);
  try {
    return response.json(
      await rendezVousService.refuserAnnulationRendezVous(id, motif, utilisateurConnecte(request), request.user || {}),
    );
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}