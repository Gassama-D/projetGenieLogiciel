import { Router } from 'express';

export const router = Router();

// Cette route vérifie que l'API est disponible.
router.get('/health', (_request, response) => {
  response.json({ status: 'ok', service: 'clinique-api' });
});

// Chaque responsable ajoutera ici une seule route pour son module.
