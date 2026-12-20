import { Router } from 'express';
import * as consultations from '../controllers/consultations.controller.js';

export const consultationsRouter = Router();

// TODO : ajouter requirePermission('consultations.read' / 'consultations.create' / 'consultations.update')
// dès qu'Aly Joseph aura défini ces permissions : les dossiers médicaux sont réservés aux utilisateurs autorisés.
consultationsRouter.get('/', consultations.lister);
consultationsRouter.get('/:id', consultations.obtenir);
consultationsRouter.post('/', consultations.creer);
consultationsRouter.put('/:id', consultations.modifier);