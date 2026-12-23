import { Router } from 'express';
import * as ordonnances from '../controllers/ordonnances.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const ordonnancesRouter = Router();

// Pas de PUT ni de DELETE : une ordonnance délivrée se conserve.
ordonnancesRouter.get('/', requirePermission('ordonnances.read'), ordonnances.lister);
ordonnancesRouter.get('/:id', requirePermission('ordonnances.read'), ordonnances.obtenir);
ordonnancesRouter.post('/', requirePermission('ordonnances.create'), ordonnances.creer);
