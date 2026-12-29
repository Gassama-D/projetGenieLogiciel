import { Router } from 'express';
import * as personnel from '../controllers/personnel.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const personnelRouter = Router();

personnelRouter.get('/', requirePermission('personnel.read'), personnel.lister);
personnelRouter.post('/', requirePermission('personnel.create'), personnel.creer);
personnelRouter.patch('/:id', requirePermission('personnel.update'), personnel.modifier);
personnelRouter.post('/services', requirePermission('personnel.create'), personnel.creerService);
personnelRouter.patch('/services/:id', requirePermission('personnel.update'), personnel.modifierService);
