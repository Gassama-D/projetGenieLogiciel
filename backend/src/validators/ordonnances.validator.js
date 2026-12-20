// Validation des données d'ordonnance avant tout traitement.
const MAX_LIGNES = 50;

// Transforme une chaîne vide en null et retire les espaces inutiles.
function nettoyer(valeur) {
  if (valeur === undefined || valeur === null) return null;
  const texte = String(valeur).trim();
  return texte === '' ? null : texte;
}

// Retourne l'entier positif correspondant, ou null si la valeur est invalide.
function entierPositif(valeur) {
  const nombre = Number(valeur);
  return Number.isInteger(nombre) && nombre > 0 ? nombre : null;
}

// Valide une ligne d'ordonnance (produit, quantité, durée, désignation facultative).
function validerLigne(ligne, numero) {
  const erreurs = [];
  const donnees = {};
  const prefixe = `Ligne ${numero} :`;

  const produitId = entierPositif(ligne?.produit_id);
  if (!produitId) erreurs.push(`${prefixe} « produit_id » doit être un identifiant valide.`);
  else donnees.produit_id = produitId;

  const quantite = entierPositif(ligne?.quantite);
  if (!quantite || quantite > 1000) erreurs.push(`${prefixe} « quantite » doit être un entier entre 1 et 1000.`);
  else donnees.quantite = quantite;

  const duree = nettoyer(ligne?.duree);
  if (duree && duree.length > 60) erreurs.push(`${prefixe} « duree » dépasse 60 caractères.`);
  else donnees.duree = duree;

  const designation = nettoyer(ligne?.designation);
  if (designation && designation.length > 150) erreurs.push(`${prefixe} « designation » dépasse 150 caractères.`);
  else donnees.designation = designation;

  return { erreurs, donnees };
}

/**
 * Valide le corps de la requête de création.
 * - consultation_id obligatoire
 * - lignes : au moins une, au plus 50
 */
export function validerOrdonnance(corps = {}) {
  const erreurs = [];
  const donnees = {};

  const consultationId = entierPositif(corps.consultation_id);
  if (!consultationId) erreurs.push('Le champ « consultation_id » doit être un identifiant valide.');
  else donnees.consultation_id = consultationId;

  if (!Array.isArray(corps.lignes) || corps.lignes.length === 0) {
    erreurs.push("L'ordonnance doit contenir au moins une ligne.");
  } else if (corps.lignes.length > MAX_LIGNES) {
    erreurs.push(`Une ordonnance ne peut pas dépasser ${MAX_LIGNES} lignes.`);
  } else {
    donnees.lignes = [];
    corps.lignes.forEach((ligne, index) => {
      const resultat = validerLigne(ligne, index + 1);
      erreurs.push(...resultat.erreurs);
      donnees.lignes.push(resultat.donnees);
    });
  }

  return { erreurs, donnees };
}