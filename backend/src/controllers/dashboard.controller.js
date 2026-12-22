import { statistiques } from '../services/dashboard.service.js';
import { gerer } from './facturation.controller.js';

// L'identité est fournie par le middleware d'authentification de développement en attendant le login définitif.
export const obtenir = gerer((req, id, user) => statistiques(req.user?.role || req.headers['x-user-role'], user));
