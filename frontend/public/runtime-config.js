/*
 * Configuration temporaire de l'environnement de test partagé.
 *
 * Le backend reste sur le poste du chef pendant la campagne de recette,
 * via un tunnel HTTPS. Cette valeur sera remplacée par l'URL du backend
 * permanent avant la mise en production finale.
 */
globalThis.__CLINIC_API_URL__ = 'https://affiliate-floppy-unexpected-ampland.trycloudflare.com/api';

// Sur le lien de recette partagé, les pages médicales doivent exercer les
// vraies routes backend. Le mode démo reste disponible en local si nécessaire.
try { globalThis.localStorage?.setItem('clinicApi', '1'); } catch { /* stockage indisponible */ }
