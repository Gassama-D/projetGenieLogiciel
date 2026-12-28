// Règles métier du stock qui ne dépendent pas de la base de données (donc faciles à tester).

export const CATEGORIE_CONSOMMABLE = 'consommable';
const MAX_TEXTE = 120;
const MAX_PRIX = 100000000;

export function erreurRegle(status, message) {
  return Object.assign(new Error(message), { status });
}

// Un consommable (gants, seringues, compresses...) sert à la clinique : il n'est jamais délivré à un patient.
export function estConsommable(categorie) {
  return String(categorie ?? '').trim().toLowerCase() === CATEGORIE_CONSOMMABLE;
}

// Les motifs de délivrance patient sont réservés à la route « délivrer une ordonnance ».
// Une sortie manuelle ne peut ni les utiliser, ni falsifier l'état « délivrée » d'une ordonnance.
export function motifReserveDelivrance(motif) {
  const texte = String(motif ?? '').trim().toLowerCase();
  return /^vente\s*-\s*ord-\d+/.test(texte) || texte.startsWith('délivrance') || texte.startsWith('delivrance');
}

function nombreDecimal(valeur, nom) {
  const texte = String(valeur ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(texte) || Number(texte) > MAX_PRIX) {
    throw erreurRegle(422, `${nom} doit être un nombre positif ou nul (2 décimales au plus).`);
  }
  return Number(texte);
}

// Valide les données d'un produit. En modification (partiel = true), seuls les champs envoyés sont contrôlés.
export function validerProduit(donnees = {}, { partiel = false } = {}) {
  const resultat = {};
  const present = (cle) => donnees[cle] !== undefined;

  if (!partiel || present('reference')) {
    const reference = String(donnees.reference ?? '').trim();
    if (!reference || reference.length > 40) throw erreurRegle(422, 'La référence est obligatoire (40 caractères au plus).');
    resultat.reference = reference;
  }
  if (!partiel || present('nom')) {
    const nom = String(donnees.nom ?? '').trim();
    if (!nom || nom.length > MAX_TEXTE) throw erreurRegle(422, `Le nom est obligatoire (${MAX_TEXTE} caractères au plus).`);
    resultat.nom = nom;
  }
  if (!partiel || present('categorie')) {
    const categorie = String(donnees.categorie ?? '').trim();
    if (!categorie || categorie.length > 60) throw erreurRegle(422, 'La catégorie est obligatoire (60 caractères au plus).');
    resultat.categorie = categorie;
  }
  if (!partiel || present('prix_achat')) resultat.prix_achat = nombreDecimal(donnees.prix_achat ?? 0, 'Le prix d’achat');
  if (!partiel || present('prix_vente')) resultat.prix_vente = nombreDecimal(donnees.prix_vente ?? 0, 'Le prix de vente');
  if (!partiel || present('seuil_alerte')) {
    const texte = String(donnees.seuil_alerte ?? 0).trim();
    if (!/^\d+$/.test(texte) || Number(texte) > 100000) throw erreurRegle(422, 'Le seuil d’alerte doit être un entier positif ou nul.');
    resultat.seuil_alerte = Number(texte);
  }
  if (partiel && Object.keys(resultat).length === 0) throw erreurRegle(422, 'Aucune modification à enregistrer.');
  return resultat;
}
