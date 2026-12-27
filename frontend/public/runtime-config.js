/*
 * Configuration de l'environnement partagé.
 * L'API est hébergée de façon permanente sur Railway afin que le lien Netlify
 * reste utilisable même lorsque le poste du chef est éteint.
 */
const currentHost = globalThis.location?.hostname || '';
const sameOriginApi = currentHost.endsWith('trycloudflare.com') || currentHost.endsWith('railway.app');
globalThis.__CLINIC_API_URL__ = sameOriginApi
  ? `${globalThis.location.origin}/api`
  : 'https://projetgenielogiciel-production.up.railway.app/api';

// Sur le lien Netlify de recette, les pages médicales doivent exercer les
// vraies routes backend. En local, la présentation peut conserver le mode
// démonstration ; le mode API reste activable manuellement si nécessaire.
try {
  if (currentHost.endsWith('netlify.app') || currentHost.endsWith('trycloudflare.com') || currentHost.endsWith('railway.app')) {
    globalThis.localStorage?.setItem('clinicApi', '1');
  }
} catch { /* stockage ou location indisponible */ }
