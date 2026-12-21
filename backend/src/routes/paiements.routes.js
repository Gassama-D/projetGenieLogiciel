import { Router } from 'express';
import * as paiements from '../controllers/paiements.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const paiementsRouter = Router();

paiementsRouter.get('/', requirePermission('finance.payment.read'), paiements.lister);
paiementsRouter.get('/:id', requirePermission('finance.payment.read'), paiements.obtenir);
paiementsRouter.get('/:id/recu', requirePermission('finance.payment.read'), paiements.recu);
paiementsRouter.post('/', requirePermission('finance.payment.create'), paiements.creer);
paiementsRouter.post('/:id/verifier', requirePermission('finance.payment.create'), paiements.valider);
paiementsRouter.post('/:id/refuser', requirePermission('finance.payment.create'), paiements.refuser);
