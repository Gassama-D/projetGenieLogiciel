import { Router } from 'express';
import * as rendezVous from '../controllers/rendez-vous.controller.js';

export const rendezVousRouter = Router();

// TODO : ajouter requirePermission('rendezvous.read' / 'rendezvous.create' / 'rendezvous.update')
// dès qu'Aly Joseph aura défini ces permissions dans middlewares/permissions.js.
rendezVousRouter.get('/', rendezVous.lister);
rendezVousRouter.get('/:id', rendezVous.obtenir);
rendezVousRouter.post('/', rendezVous.creer);
rendezVousRouter.put('/:id', rendezVous.modifier);
rendezVousRouter.patch('/:id/confirmer', rendezVous.confirmer);
rendezVousRouter.patch('/:id/annuler', rendezVous.annuler);
rendezVousRouter.post('/:id/confirmer', rendezVous.confirmer);
rendezVousRouter.post('/:id/annuler', rendezVous.annuler);