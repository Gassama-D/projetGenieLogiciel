// Règles métier du backend qui ne dépendent pas de MySQL : consommables, motifs réservés, validation des produits.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { estConsommable, motifReserveDelivrance, validerProduit } from '../../backend/src/services/regles-stock.js';

test('consommable : reconnu sans tenir compte de la casse ni des espaces', () => {
  assert.equal(estConsommable('Consommable'), true);
  assert.equal(estConsommable(' consommable '), true);
  assert.equal(estConsommable('CONSOMMABLE'), true);
  assert.equal(estConsommable('Antalgique'), false);
  assert.equal(estConsommable(null), false);
  assert.equal(estConsommable(''), false);
});

test('motifs de délivrance patient réservés à la route ordonnance', () => {
  assert.equal(motifReserveDelivrance('Vente - ORD-12'), true);
  assert.equal(motifReserveDelivrance('vente - ord-3'), true);
  assert.equal(motifReserveDelivrance('Délivrance : ORD-TEST'), true);
  assert.equal(motifReserveDelivrance('delivrance patient'), true);
  assert.equal(motifReserveDelivrance('Casse'), false);
  assert.equal(motifReserveDelivrance('Usage interne'), false);
  assert.equal(motifReserveDelivrance('Perte lors du transport'), false);
});

const produitValide = { reference: 'MED-100', nom: 'Ibuprofène 200 mg', categorie: 'Anti-inflammatoire', prix_achat: '150', prix_vente: '250,50', seuil_alerte: 20 };

test('produit : création valide, prix à virgule acceptés', () => {
  assert.deepEqual(validerProduit(produitValide), { reference: 'MED-100', nom: 'Ibuprofène 200 mg', categorie: 'Anti-inflammatoire', prix_achat: 150, prix_vente: 250.5, seuil_alerte: 20 });
});

test('produit : référence, nom et catégorie obligatoires', () => {
  for (const champ of ['reference', 'nom', 'categorie']) {
    assert.throws(() => validerProduit({ ...produitValide, [champ]: '  ' }), (erreur) => erreur.status === 422, champ);
  }
});

test('produit : prix négatif, texte ou seuil invalide refusés', () => {
  assert.throws(() => validerProduit({ ...produitValide, prix_vente: '-5' }), (erreur) => erreur.status === 422);
  assert.throws(() => validerProduit({ ...produitValide, prix_achat: 'abc' }), (erreur) => erreur.status === 422);
  assert.throws(() => validerProduit({ ...produitValide, seuil_alerte: '1.5' }), (erreur) => erreur.status === 422);
  assert.throws(() => validerProduit({ ...produitValide, seuil_alerte: -1 }), (erreur) => erreur.status === 422);
});

test('produit : la modification ne contrôle que les champs envoyés', () => {
  assert.deepEqual(validerProduit({ seuil_alerte: 5 }, { partiel: true }), { seuil_alerte: 5 });
  assert.throws(() => validerProduit({}, { partiel: true }), (erreur) => erreur.status === 422);
  assert.throws(() => validerProduit({ nom: '' }, { partiel: true }), (erreur) => erreur.status === 422);
});
