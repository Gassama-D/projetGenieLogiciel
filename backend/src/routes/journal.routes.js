import { Router } from 'express';
import { requirePermission } from '../middlewares/permissions.js';
import * as journal from '../controllers/journal.controller.js';

export const journalRouter = Router();
journalRouter.get('/', requirePermission('journal.read'), journal.lister);
