import express from 'express';
import cors from 'cors';
import { router } from './routes/index.js';

export const app = express();

// Ces middlewares préparent l'API pour le frontend.
app.use(cors());
app.use(express.json());
app.use('/api', router);
