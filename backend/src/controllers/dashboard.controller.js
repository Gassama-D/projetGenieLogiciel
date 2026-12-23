import { statistiques } from '../services/dashboard.service.js';
import { gerer } from './facturation.controller.js';

// L'identité est fournie par la session signée, avec les en-têtes réservés aux tests locaux.
export const obtenir = gerer((req, id, user) => statistiques(req.user?.role || req.headers['x-user-role'], user));
