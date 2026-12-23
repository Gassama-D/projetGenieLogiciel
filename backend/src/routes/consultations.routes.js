import { Router } from 'express';
import * as consultations from '../controllers/consultations.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const consultationsRouter = Router();

consultationsRouter.get('/', requirePermission('consultations.read'), consultations.lister);
consultationsRouter.get('/:id', requirePermission('consultations.read'), consultations.obtenir);
consultationsRouter.post('/', requirePermission('consultations.create'), consultations.creer);
consultationsRouter.put('/:id', requirePermission('consultations.update'), consultations.modifier);
