import { Router } from 'express';
import * as factures from '../controllers/facturation.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const facturationRouter = Router();

facturationRouter.get('/', requirePermission('finance.invoice.read'), factures.lister);
facturationRouter.get('/patients', requirePermission('finance.invoice.create'), factures.rechercherPatients);
facturationRouter.get('/produits', requirePermission('finance.invoice.create'), factures.rechercherProduits);
facturationRouter.get('/:id', requirePermission('finance.invoice.read'), factures.obtenir);
facturationRouter.post('/', requirePermission('finance.invoice.create'), factures.creer);
facturationRouter.put('/:id', requirePermission('finance.invoice.update'), factures.modifier);
