import { Router } from 'express';
import * as patients from '../controllers/patients.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const patientsRouter = Router();

patientsRouter.get('/', requirePermission('patients.read'), patients.lister);
patientsRouter.get('/:id', requirePermission('patients.read'), patients.obtenir);
patientsRouter.post('/', requirePermission('patients.create'), patients.creer);
patientsRouter.put('/:id', requirePermission('patients.update'), patients.modifier);
