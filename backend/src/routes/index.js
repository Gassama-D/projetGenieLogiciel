import { Router } from 'express';
import { facturationRouter } from './facturation.routes.js';
import { paiementsRouter } from './paiements.routes.js';
import { dashboardRouter } from './dashboard.routes.js';

export const router = Router();

// Cette route vérifie que l'API est disponible.
router.get('/health', (_request, response) => {
  response.json({ status: 'ok', service: 'clinique-api' });
});

// Chaque responsable ajoutera ici une seule route pour son module.
router.use('/facturation', facturationRouter);
router.use('/paiements', paiementsRouter);
router.use('/dashboard', dashboardRouter);
