import { statistiques } from '../services/dashboard.service.js';
import { gerer } from './facturation.controller.js';

// L'identité est fournie uniquement par la session Bearer vérifiée.
export const obtenir = gerer((req, id, user) => statistiques(req.user?.role, user));
