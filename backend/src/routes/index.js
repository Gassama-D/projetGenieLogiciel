import { Router } from 'express';
import { facturationRouter } from './facturation.routes.js';
import { paiementsRouter } from './paiements.routes.js';
import { dashboardRouter } from './dashboard.routes.js';
import { patientsRouter } from './patients.routes.js';
import { rendezVousRouter } from './rendez-vous.routes.js';
import { consultationsRouter } from './consultations.routes.js';
import { ordonnancesRouter } from './ordonnances.routes.js';
import { medecinsRouter } from './medecins.routes.js';
import { authRouter } from './auth.routes.js';
import { inventaireRouter } from './inventaire.routes.js';
import { journalRouter } from './journal.routes.js';
import { personnelRouter } from './personnel.routes.js';
export const router = Router();

// Cette route vérifie que l'API est disponible.
router.get('/health', (_request, response) => {
  response.json({ status: 'ok', service: 'clinique-api' });
});

router.use('/auth', authRouter);
router.use('/', inventaireRouter);

// Chaque responsable ajoutera ici une seule route pour son module.
router.use('/facturation', facturationRouter);
router.use('/paiements', paiementsRouter);
router.use('/dashboard', dashboardRouter);
router.use('/patients', patientsRouter);
router.use('/rendez-vous', rendezVousRouter);
router.use('/consultations', consultationsRouter);
router.use('/ordonnances', ordonnancesRouter);
router.use('/medecins', medecinsRouter);
router.use('/journal', journalRouter);
router.use('/personnel', personnelRouter);
