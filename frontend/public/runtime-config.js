/*
 * Configuration de l'environnement partagé.
 * L'API est hébergée de façon permanente sur Railway afin que le lien Netlify
 * reste utilisable même lorsque le poste du chef est éteint.
 */
globalThis.__CLINIC_API_URL__ = 'https://projetgenielogiciel-production.up.railway.app/api';

// Sur le lien Netlify de recette, les pages médicales doivent exercer les
// vraies routes backend. En local, la présentation peut conserver le mode
// démonstration ; le mode API reste activable manuellement si nécessaire.
try {
  const hostname = globalThis.location?.hostname || '';
  if (hostname.endsWith('netlify.app')) globalThis.localStorage?.setItem('clinicApi', '1');
} catch { /* stockage ou location indisponible */ }
