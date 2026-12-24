import { Router } from 'express';
import * as medecins from '../controllers/medecins.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const medecinsRouter = Router();

// La liste des médecins sert à choisir un médecin lors de la prise d'un rendez-vous.
medecinsRouter.get('/', requirePermission('rendezvous.create'), medecins.lister);
