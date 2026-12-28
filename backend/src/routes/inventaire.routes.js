import { Router } from 'express';
import * as inventaire from '../controllers/inventaire.controller.js';
import { requirePermission } from '../middlewares/permissions.js';

export const inventaireRouter = Router();

inventaireRouter.get('/produits', requirePermission('produits.read'), inventaire.produits);
inventaireRouter.post('/produits', requirePermission('produits.write'), inventaire.creerProduit);
inventaireRouter.patch('/produits/:id', requirePermission('produits.write'), inventaire.modifierProduit);
inventaireRouter.get('/lots', requirePermission('stock.read'), inventaire.lots);
inventaireRouter.get('/mouvements-stock', requirePermission('stock.read'), inventaire.mouvements);
inventaireRouter.post('/stock/entrees', requirePermission('stock.write'), inventaire.entree);
inventaireRouter.post('/stock/sorties', requirePermission('stock.write'), inventaire.sortie);
inventaireRouter.get('/materiel', requirePermission('materiel.read'), inventaire.materiel);
inventaireRouter.get('/materiel/operations', requirePermission('materiel.read'), inventaire.operationsMateriel);
inventaireRouter.post('/materiel', requirePermission('materiel.create'), inventaire.ajouterMateriel);
inventaireRouter.patch('/materiel/:id/etat', requirePermission('materiel.update'), inventaire.changerEtatMateriel);
