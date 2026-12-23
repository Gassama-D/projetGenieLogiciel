import * as service from '../services/paiements.service.js';
import { validerPaiement } from '../validators/paiements.validator.js';
import { gerer, verifier } from './facturation.controller.js';

export const lister = gerer((req) => service.listerPaiements(req.query));
export const obtenir = gerer((req, id) => service.obtenirPaiement(id));
export const creer = gerer((req, id, user) => service.creerPaiement(verifier(validerPaiement(req.body)), user), 201);
export const valider = gerer((req, id, user) => service.traiterPaiement(id, 'Vérifié', user));
export const refuser = gerer((req, id, user) => service.traiterPaiement(id, 'Refusé', user));
export const recu = gerer((req, id) => service.obtenirRecu(id));
