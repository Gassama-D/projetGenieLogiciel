// Validation des données de consultation avant tout traitement.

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

/**
 * Valide le corps de la requête.
 * - création : rendez_vous_id obligatoire, avec au moins une observation ou un diagnostic
 * - modification (partiel = true) : seuls les champs envoyés sont vérifiés
 * Le patient et le médecin sont repris du rendez-vous, ils ne sont pas envoyés par le client.
 */
export function validerConsultation(corps = {}, { partiel = false } = {}) {
  const erreurs = [];
  const donnees = {};

  if (!partiel) {
    const rendezVousId = entierPositif(corps.rendez_vous_id);
    if (!rendezVousId) erreurs.push('Le champ « rendez_vous_id » doit être un identifiant valide.');
    else donnees.rendez_vous_id = rendezVousId;
  }

  for (const champ of ['observations', 'diagnostic']) {
    if (corps[champ] === undefined) continue;
    const valeur = nettoyer(corps[champ]);
    if (valeur && valeur.length > 10000) erreurs.push(`Le champ « ${champ} » dépasse 10 000 caractères.`);
    else donnees[champ] = valeur;
  }

  // Motif de la consultation (facultatif, repris du rendez-vous s'il n'est pas envoyé).
  if (corps.motif !== undefined) {
    const valeur = nettoyer(corps.motif);
    if (valeur && valeur.length > 255) erreurs.push('Le motif dépasse 255 caractères.');
    else donnees.motif = valeur;
  }

  if (!partiel && !donnees.observations && !donnees.diagnostic) {
    erreurs.push('Renseignez au moins les observations ou le diagnostic.');
  }
  if (partiel && erreurs.length === 0 && Object.keys(donnees).length === 0) {
    erreurs.push('Aucun champ à modifier.');
  }

  return { erreurs, donnees };
}