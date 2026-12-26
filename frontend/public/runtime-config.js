/*
 * Configuration temporaire de l'environnement de test partagé.
 *
 * Le backend reste sur le poste du chef pendant la campagne de recette,
 * via un tunnel HTTPS. Cette valeur sera remplacée par l'URL du backend
 * permanent avant la mise en production finale.
 */
globalThis.__CLINIC_API_URL__ = 'https://nevada-liverpool-complement-travelers.trycloudflare.com/api';

// Sur le lien Netlify de recette, les pages médicales doivent exercer les
// vraies routes backend. En local, la présentation peut conserver le mode
// démonstration ; le mode API reste activable manuellement si nécessaire.
try {
  const hostname = globalThis.location?.hostname || '';
  if (hostname.endsWith('netlify.app')) globalThis.localStorage?.setItem('clinicApi', '1');
} catch { /* stockage ou location indisponible */ }
