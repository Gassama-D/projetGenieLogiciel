import { Router } from 'express';
import * as dashboard from '../controllers/dashboard.controller.js';

export const dashboardRouter = Router();

dashboardRouter.get('/', dashboard.obtenir);
