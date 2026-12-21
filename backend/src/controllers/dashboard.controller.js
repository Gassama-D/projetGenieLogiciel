import { statistiques } from '../services/dashboard.service.js';
import { gerer } from './facturation.controller.js';

// TODO : n'utiliser que request.user dès que l'authentification sera en place.
export const obtenir = gerer((req, id, user) => statistiques(req.user?.role || req.headers['x-user-role'], user));
