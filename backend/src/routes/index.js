import { Router } from 'express';
import { patientsRouter } from './patients.routes.js';
import { rendezVousRouter } from './rendez-vous.routes.js';
import { consultationsRouter } from './consultations.routes.js';
import { ordonnancesRouter } from './ordonnances.routes.js';
export const router = Router();

// Cette route vérifie que l'API est disponible.
router.get('/health', (_request, response) => {
  response.json({ status: 'ok', service: 'clinique-api' });
});

// Chaque responsable ajoutera ici une seule route pour son module.
router.use('/patients', patientsRouter);
router.use('/rendez-vous', rendezVousRouter);
router.use('/consultations', consultationsRouter);
router.use('/ordonnances', ordonnancesRouter);
