// Validation des données de rendez-vous avant tout traitement.
const FORMAT_DATE = /^\d{4}-\d{2}-\d{2}$/;
const FORMAT_HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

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

// Vérifie qu'une date AAAA-MM-JJ existe réellement (pas de 31 février).
function dateExiste(valeur) {
  if (!FORMAT_DATE.test(valeur)) return false;
  const date = new Date(`${valeur}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === valeur;
}

// Date et heure actuelles du serveur, au format AAAA-MM-JJ et HH:MM.
function maintenant() {
  const actuel = new Date();
  const deuxChiffres = (nombre) => String(nombre).padStart(2, '0');
  return {
    date: `${actuel.getFullYear()}-${deuxChiffres(actuel.getMonth() + 1)}-${deuxChiffres(actuel.getDate())}`,
    heure: `${deuxChiffres(actuel.getHours())}:${deuxChiffres(actuel.getMinutes())}`,
  };
}

// Règle métier : on ne peut pas choisir un créneau passé.
// Si la date est celle du jour, l'heure doit être postérieure à l'heure actuelle.
export function creneauDansLePasse(date, heure) {
  const actuel = maintenant();
  return date < actuel.date || (date === actuel.date && heure <= actuel.heure);
}

/**
 * Valide le corps de la requête.
 * - création : patient, médecin, date et heure obligatoires
 * - modification (partiel = true) : médecin, date et heure, seuls les champs envoyés sont vérifiés
 */
export function validerRendezVous(corps = {}, { partiel = false } = {}) {
  const erreurs = [];
  const donnees = {};

  const champsIdentifiants = partiel ? ['medecin_id'] : ['patient_id', 'medecin_id'];
  for (const champ of champsIdentifiants) {
    if (corps[champ] === undefined) {
      if (!partiel) erreurs.push(`Le champ « ${champ} » est obligatoire.`);
      continue;
    }
    const identifiant = entierPositif(corps[champ]);
    if (!identifiant) erreurs.push(`Le champ « ${champ} » doit être un identifiant valide.`);
    else donnees[champ] = identifiant;
  }

  if (corps.date_rendez_vous === undefined) {
    if (!partiel) erreurs.push('Le champ « date_rendez_vous » est obligatoire.');
  } else {
    const valeur = nettoyer(corps.date_rendez_vous);
    if (!valeur || !dateExiste(valeur)) erreurs.push('La date doit être valide, au format AAAA-MM-JJ.');
    else donnees.date_rendez_vous = valeur;
  }

  if (corps.heure === undefined) {
    if (!partiel) erreurs.push('Le champ « heure » est obligatoire.');
  } else {
    const valeur = nettoyer(corps.heure);
    if (!valeur || !FORMAT_HEURE.test(valeur)) erreurs.push("L'heure doit être valide, au format HH:MM.");
    else donnees.heure = valeur;
  }
  if (!partiel && corps.rendez_vous_remplace_id !== undefined && corps.rendez_vous_remplace_id !== null) {
    const remplaceId = entierPositif(corps.rendez_vous_remplace_id);
    if (!remplaceId) erreurs.push('Le champ « rendez_vous_remplace_id » doit être un identifiant valide.');
    else donnees.rendez_vous_remplace_id = remplaceId;
  }

  if (corps.motif !== undefined) {
    const valeur = nettoyer(corps.motif);
    if (valeur && valeur.length > 255) erreurs.push('Le motif dépasse 255 caractères.');
    else donnees.motif = valeur;
  }

  if (partiel && erreurs.length === 0 && Object.keys(donnees).length === 0) {
    erreurs.push('Aucun champ à modifier.');
  }

  return { erreurs, donnees };
}

// Valide la demande d'annulation : le motif est obligatoire.
export function validerAnnulation(corps = {}) {
  const motif = nettoyer(corps.motif_annulation ?? corps.motif);
  if (!motif) return { erreurs: ["Le motif d'annulation est obligatoire."], donnees: {} };
  if (motif.length > 255) return { erreurs: ["Le motif d'annulation dépasse 255 caractères."], donnees: {} };
  return { erreurs: [], donnees: { motif_annulation: motif } };
}