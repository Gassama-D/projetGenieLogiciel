import { Router } from 'express';
import * as ordonnances from '../controllers/ordonnances.controller.js';
import * as delivrance from '../controllers/delivrance.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const ordonnancesRouter = Router();

// Pas de PUT ni de DELETE : une ordonnance délivrée se conserve.
ordonnancesRouter.get('/', requirePermission('ordonnances.read'), ordonnances.lister);
ordonnancesRouter.get('/:id', requirePermission('ordonnances.read'), ordonnances.obtenir);
ordonnancesRouter.post('/', requirePermission('ordonnances.create'), ordonnances.creer);

// Délivrance « tout ou rien » : toutes les lignes sortent du stock, ou aucune. Réservée à qui peut sortir du stock.
ordonnancesRouter.post('/:id/delivrer', requirePermission('stock.write'), delivrance.delivrer);
