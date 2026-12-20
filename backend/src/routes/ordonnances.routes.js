import { Router } from 'express';
import * as ordonnances from '../controllers/ordonnances.controller.js';

export const ordonnancesRouter = Router();

// TODO : ajouter requirePermission('ordonnances.read' / 'ordonnances.create')
// dès qu'Aly Joseph aura défini ces permissions dans middlewares/permissions.js.
// Pas de PUT ni de DELETE : une ordonnance délivrée se conserve.
ordonnancesRouter.get('/', ordonnances.lister);
ordonnancesRouter.get('/:id', ordonnances.obtenir);
ordonnancesRouter.post('/', ordonnances.creer);