// Validation des données de facturation.
export const entierPositif = (v) => Number.isInteger(Number(v)) && Number(v) > 0 && Number(v) <= 2147483647;

export function validerFacture(corps = {}, { partiel = false } = {}) {
  const erreurs = [];
  const donnees = { lignes: [] };

  if (!partiel) {
    if (!entierPositif(corps.patient_id)) erreurs.push('patient_id est obligatoire.');
    else donnees.patient_id = Number(corps.patient_id);
    if (corps.ordonnance_id !== undefined && corps.ordonnance_id !== null) {
      if (!entierPositif(corps.ordonnance_id)) erreurs.push('ordonnance_id est invalide.');
      else donnees.ordonnance_id = Number(corps.ordonnance_id);
    }
  }

  const lignes = corps.lignes ?? [];
  if (!Array.isArray(lignes)) return { erreurs: [...erreurs, 'lignes doit être une liste.'], donnees };
  if (lignes.length === 0 && !donnees.ordonnance_id) erreurs.push('La facture doit comporter au moins une ligne.');

  lignes.forEach((ligne, i) => {
    const n = i + 1;
    const quantite = ligne?.quantite ?? 1;
    if (!entierPositif(quantite)) erreurs.push(`Ligne ${n} : quantité invalide.`);

    // Produit : le libellé et le prix viennent de la base, jamais du navigateur.
    if (ligne?.produit_id !== undefined && ligne.produit_id !== null) {
      if (!entierPositif(ligne.produit_id)) erreurs.push(`Ligne ${n} : produit_id invalide.`);
      donnees.lignes.push({ produit_id: Number(ligne.produit_id), quantite: Number(quantite) });
      return;
    }

    // Acte médical : libellé et prix saisis.
    const libelle = String(ligne?.libelle ?? '').trim();
    const prix = Number(ligne?.prix_unitaire);
    if (!libelle || libelle.length > 150) erreurs.push(`Ligne ${n} : libellé obligatoire (150 caractères au plus).`);
    if (!(prix > 0 && prix <= 1e9)) erreurs.push(`Ligne ${n} : prix unitaire invalide.`);
    donnees.lignes.push({ produit_id: null, libelle, quantite: Number(quantite), prix_unitaire: prix });
  });

  return { erreurs, donnees };
}
