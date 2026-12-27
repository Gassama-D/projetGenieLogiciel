import * as inventaire from '../services/inventaire.service.js';

function utilisateurId(request) {
  return request.user?.id ?? null;
}

function gerer(action, status = 200) {
  return async (request, response) => {
    try {
      return response.status(status).json(await action(request));
    } catch (error) {
      if (error.status) return response.status(error.status).json({ message: error.message });
      console.error('Erreur inventaire :', error);
      return response.status(500).json({ message: 'Erreur interne du serveur.' });
    }
  };
}

export const produits = gerer((request) => inventaire.listerProduits(request.query.q));
export const creerProduit = gerer((request) => inventaire.creerProduit(request.body || {}, utilisateurId(request)), 201);
export const modifierProduit = gerer((request) => inventaire.modifierProduit(request.params.id, request.body || {}, utilisateurId(request)));
export const lots = gerer((request) => inventaire.listerLots(request.query.produit_id));
export const mouvements = gerer((request) => inventaire.listerMouvements(request.query.page, request.query.limite));
export const entree = gerer((request) => inventaire.creerEntree(request.body || {}, utilisateurId(request)), 201);
export const sortie = gerer((request) => inventaire.creerSortie(request.body || {}, utilisateurId(request)), 201);
export const materiel = gerer(() => inventaire.listerMateriel());
export const operationsMateriel = gerer(() => inventaire.listerOperationsMateriel());
export const ajouterMateriel = gerer((request) => inventaire.creerMateriel(request.body || {}, utilisateurId(request)), 201);
export const changerEtatMateriel = gerer((request) => inventaire.changerEtatMateriel(request.params.id, request.body?.etat, utilisateurId(request)));
