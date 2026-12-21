import { Router } from 'express';
import * as patients from '../controllers/patients.controller.js';

export const patientsRouter = Router();

// TODO : ajouter requirePermission('patients.read' / 'patients.create' / 'patients.update')
// dès qu'Aly Joseph aura défini ces permissions dans middlewares/permissions.js.
patientsRouter.get('/', patients.lister);
patientsRouter.get('/:id', patients.obtenir);
patientsRouter.post('/', patients.creer);
patientsRouter.put('/:id', patients.modifier);