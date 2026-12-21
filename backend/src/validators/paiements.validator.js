import { entierPositif } from './facturation.validator.js';

const MODES = ['Espèces', 'Orange Money'];

export function validerPaiement(corps = {}) {
  const erreurs = [];
  // Cahier des charges 13.3 : aucun code PIN ni OTP ne doit être reçu ou enregistré.
  if (Object.keys(corps).some((cle) => /pin|otp/i.test(cle))) {
    erreurs.push('Ne jamais envoyer de code PIN ou OTP.');
  }
  if (!entierPositif(corps.facture_id)) erreurs.push('facture_id est obligatoire.');
  const montant = Number(corps.montant);
  if (!(montant >= 0.01 && montant <= 1e9)) erreurs.push('Le montant doit être positif.');
  if (!MODES.includes(corps.mode)) erreurs.push('Le mode doit être « Espèces » ou « Orange Money ».');
  const reference = String(corps.reference_transaction ?? '').trim() || null;
  if (corps.mode === 'Orange Money' && !reference) erreurs.push('La référence Orange Money est obligatoire.');
  if (reference && reference.length > 120) erreurs.push('La référence dépasse 120 caractères.');

  return {
    erreurs,
    donnees: { facture_id: Number(corps.facture_id), montant, mode: corps.mode, reference_transaction: reference },
  };
}
