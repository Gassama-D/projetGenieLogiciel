// Validation des données patient avant tout traitement.
const SEXES = ['F', 'M', 'Autre'];
const GROUPES_SANGUINS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const FORMAT_DATE = /^\d{4}-\d{2}-\d{2}$/;
const FORMAT_TELEPHONE = /^\+?[0-9\s().-]{6,30}$/;

// Transforme une chaîne vide en null et retire les espaces inutiles.
function nettoyer(valeur) {
  if (valeur === undefined || valeur === null) return null;
  const texte = String(valeur).trim();
  return texte === '' ? null : texte;
}

// Vérifie qu'une date AAAA-MM-JJ existe réellement et n'est pas dans le futur.
function dateNaissanceValide(valeur) {
  if (!FORMAT_DATE.test(valeur)) return false;
  const date = new Date(`${valeur}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== valeur) return false;
  return valeur <= new Date().toISOString().slice(0, 10);
}

/**
 * Valide le corps de la requête.
 * - création : nom et prénom obligatoires
 * - modification (partiel = true) : seuls les champs envoyés sont vérifiés
 */
export function validerPatient(corps = {}, { partiel = false } = {}) {
  const erreurs = [];
  const donnees = {};

  for (const champ of ['nom', 'prenom']) {
    if (corps[champ] === undefined) {
      if (!partiel) erreurs.push(`Le champ « ${champ} » est obligatoire.`);
      continue;
    }
    const valeur = nettoyer(corps[champ]);
    if (!valeur) erreurs.push(`Le champ « ${champ} » ne peut pas être vide.`);
    else if (valeur.length > 80) erreurs.push(`Le champ « ${champ} » dépasse 80 caractères.`);
    else donnees[champ] = valeur;
  }

  if (corps.date_naissance !== undefined) {
    const valeur = nettoyer(corps.date_naissance);
    if (valeur && !dateNaissanceValide(valeur)) {
      erreurs.push('La date de naissance doit être une date passée au format AAAA-MM-JJ.');
    } else donnees.date_naissance = valeur;
  }

  if (corps.sexe !== undefined) {
    const valeur = nettoyer(corps.sexe);
    if (valeur && !SEXES.includes(valeur)) erreurs.push('Le sexe doit être F, M ou Autre.');
    else donnees.sexe = valeur;
  }

  if (corps.telephone !== undefined) {
    const valeur = nettoyer(corps.telephone);
    if (valeur && !FORMAT_TELEPHONE.test(valeur)) erreurs.push('Le numéro de téléphone est invalide.');
    else donnees.telephone = valeur;
  }

  if (corps.adresse !== undefined) {
    const valeur = nettoyer(corps.adresse);
    if (valeur && valeur.length > 255) erreurs.push("L'adresse dépasse 255 caractères.");
    else donnees.adresse = valeur;
  }
  if (corps.groupe_sanguin !== undefined) {
    const valeur = nettoyer(corps.groupe_sanguin);
    if (valeur && !GROUPES_SANGUINS.includes(valeur)) {
      erreurs.push('Le groupe sanguin est invalide (A+, A-, B+, B-, AB+, AB-, O+, O-).');
    } else donnees.groupe_sanguin = valeur;
  }
  if (partiel && erreurs.length === 0 && Object.keys(donnees).length === 0) {
    erreurs.push('Aucun champ à modifier.');
  }

  return { erreurs, donnees };
}