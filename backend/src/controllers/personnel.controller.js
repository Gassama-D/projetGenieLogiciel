import * as personnel from '../services/personnel.service.js';

function gerer(action, status = 200) {
  return async (request, response) => {
    try {
      return response.status(status).json(await action(request));
    } catch (error) {
      if (error.status) return response.status(error.status).json({ message: error.message });
      console.error('Erreur personnel :', error);
      return response.status(500).json({ message: 'Erreur interne du serveur.' });
    }
  };
}

const userId = (request) => request.user?.id ?? null;

export const lister = gerer(() => personnel.listerPersonnel());
export const creer = gerer((request) => personnel.creerPersonnel(request.body || {}, userId(request)), 201);
export const modifier = gerer((request) => personnel.modifierPersonnel(request.params.id, request.body || {}, userId(request)));
export const creerService = gerer((request) => personnel.creerService(request.body || {}, userId(request)), 201);
export const modifierService = gerer((request) => personnel.modifierService(request.params.id, request.body || {}, userId(request)));
