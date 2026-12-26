import { Router } from 'express';
import * as dashboard from '../controllers/dashboard.controller.js';
import { requireAuthenticated } from '../middlewares/authentication.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', requireAuthenticated, dashboard.obtenir);
