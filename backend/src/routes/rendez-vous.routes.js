import { Router } from 'express';
import * as rendezVous from '../controllers/rendez-vous.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const rendezVousRouter = Router();

rendezVousRouter.get('/', requirePermission('rendezvous.read'), rendezVous.lister);
rendezVousRouter.get('/:id', requirePermission('rendezvous.read'), rendezVous.obtenir);
rendezVousRouter.post('/', requirePermission('rendezvous.create'), rendezVous.creer);
rendezVousRouter.put('/:id', requirePermission('rendezvous.update'), rendezVous.modifier);
rendezVousRouter.patch('/:id/confirmer', requirePermission('rendezvous.confirm'), rendezVous.confirmer);
rendezVousRouter.patch('/:id/annuler', requirePermission('rendezvous.cancel'), rendezVous.annuler);
// Les deux verbes sont acceptés pendant la transition vers le contrat API validé.
rendezVousRouter.post('/:id/confirmer', requirePermission('rendezvous.confirm'), rendezVous.confirmer);
rendezVousRouter.post('/:id/annuler', requirePermission('rendezvous.cancel'), rendezVous.annuler);
