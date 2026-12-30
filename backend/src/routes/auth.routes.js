import { Router } from 'express';
import * as auth from '../services/auth.service.js';
import { requirePermission } from '../middlewares/permissions.js';
import { limiterConnexions } from '../middlewares/login-rate-limit.js';

export const authRouter = Router();

function repondreErreur(response, error) {
  if (error.status) return response.status(error.status).json({ message: error.message });
  if (error.code === 'ER_NO_SUCH_TABLE') return response.status(503).json({ message: 'La structure utilisateurs n’est pas encore installée.' });
  console.error('Erreur authentification :', error);
  return response.status(500).json({ message: 'Erreur interne du serveur.' });
}

// Crée une demande inactive : un administrateur doit valider le compte avant la connexion.
authRouter.post('/register', async (request, response) => {
  try {
    const resultat = await auth.inscrire(request.body || {});
    return response.status(201).json({ message: 'Demande créée. Un administrateur doit activer le compte.', ...resultat });
  } catch (error) {
    return repondreErreur(response, error);
  }
});

// La création de comptes avec un rôle de personnel est réservée à l'administrateur.
authRouter.post('/users', requirePermission('personnel.create'), async (request, response) => {
  try {
    const resultat = await auth.creerUtilisateurParAdministrateur(request.body || {});
    return response.status(201).json({ message: 'Compte créé en attente d’activation.', ...resultat });
  } catch (error) {
    return repondreErreur(response, error);
  }
});

// Vérifie les identifiants et retourne la session signée de l'utilisateur actif.
authRouter.post('/login', limiterConnexions(), async (request, response) => {
  try {
    const resultat = await auth.connecter(request.body?.login, request.body?.password);
    return response.json(resultat);
  } catch (error) {
    return repondreErreur(response, error);
  }
});

// La liste est réservée aux responsables autorisés à gérer le personnel.
authRouter.get('/users', requirePermission('personnel.read'), async (_request, response) => {
  try {
    return response.json({ utilisateurs: await auth.listerUtilisateurs() });
  } catch (error) {
    return repondreErreur(response, error);
  }
});

// Seul l'administrateur peut activer un compte en attente.
authRouter.patch('/users/:id/activate', requirePermission('personnel.update'), async (request, response) => {
  try {
    return response.json(await auth.activerUtilisateur(Number(request.params.id)));
  } catch (error) {
    return repondreErreur(response, error);
  }
});
