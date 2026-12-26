import { Router } from 'express';
import * as rendezVous from '../controllers/rendez-vous.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const rendezVousRouter = Router();

rendezVousRouter.get('/', requirePermission('rendezvous.read'), rendezVous.lister);
rendezVousRouter.get('/:id', requirePermission('rendezvous.read'), rendezVous.obtenir);
rendezVousRouter.post('/', requirePermission('rendezvous.create'), rendezVous.creer);
rendezVousRouter.put('/:id', requirePermission('rendezvous.update'), rendezVous.modifier);
// Les deux verbes sont acceptés pendant la transition vers le contrat API validé.
rendezVousRouter.patch('/:id/confirmer', requirePermission('rendezvous.confirm'), rendezVous.confirmer);
rendezVousRouter.post('/:id/confirmer', requirePermission('rendezvous.confirm'), rendezVous.confirmer);
rendezVousRouter.patch('/:id/annuler', requirePermission('rendezvous.cancel'), rendezVous.annuler);
rendezVousRouter.post('/:id/annuler', requirePermission('rendezvous.cancel'), rendezVous.annuler);

// Annulation demandée par un patient : la demande, puis la décision de la réception.
rendezVousRouter.patch('/:id/demande-annulation', requirePermission('rendezvous.cancel'), rendezVous.demanderAnnulation);
rendezVousRouter.post('/:id/demande-annulation', requirePermission('rendezvous.cancel'), rendezVous.demanderAnnulation);
rendezVousRouter.patch('/:id/valider-annulation', requirePermission('rendezvous.confirm'), rendezVous.accepterAnnulation);
rendezVousRouter.post('/:id/valider-annulation', requirePermission('rendezvous.confirm'), rendezVous.accepterAnnulation);
rendezVousRouter.patch('/:id/refuser-annulation', requirePermission('rendezvous.confirm'), rendezVous.refuserAnnulation);
rendezVousRouter.post('/:id/refuser-annulation', requirePermission('rendezvous.confirm'), rendezVous.refuserAnnulation);