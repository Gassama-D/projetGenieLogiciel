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

// Portée d'accès issue de la session : un médecin ne voit que ses rendez-vous, un patient que les siens.
// Un compte médecin ou patient sans fiche liée reçoit -1, qui ne correspond à rien.
// Les autres profils autorisés (accueil, etc.) ne sont pas restreints.
function portee(request) {
  const role = request.user?.role;
  if (role === 'Médecin') return { medecinId: request.user.medecinId ?? -1 };
  if (role === 'Patient') return { patientId: request.user.patientId ?? -1 };
  return {};
}

export async function lister(request, response) {
  try {
    response.json(await rendezVousService.listerRendezVous(request.query, portee(request)));
  } catch (erreur) {
    repondreErreur(response, erreur);
  }
}

export async function obtenir(request, response) {
  const id = lireId(request);
  if (!id) return response.status(400).json({ message: 'Identifiant invalide.' });
  try {
    return response.json(await rendezVousService.obtenirRendezVous(id, portee(request)));
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}

export async function creer(request, response) {
  const { erreurs, donnees } = validerRendezVous(request.body);
  if (erreurs.length > 0) return response.status(400).json({ message: 'Données invalides.', details: erreurs });
  try {
    const rendezVous = await rendezVousService.creerRendezVous(donnees, utilisateurConnecte(request), portee(request));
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
      await rendezVousService.modifierRendezVous(id, donnees, utilisateurConnecte(request), portee(request)),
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
      await rendezVousService.confirmerRendezVous(id, utilisateurConnecte(request), portee(request)),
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
        request.user?.role ?? null,
        portee(request),
      ),
    );
  } catch (erreur) {
    return repondreErreur(response, erreur);
  }
}