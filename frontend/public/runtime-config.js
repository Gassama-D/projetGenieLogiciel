/*
 * Configuration temporaire de l'environnement de test partagé.
 *
 * Le backend reste sur le poste du chef pendant la campagne de recette,
 * via un tunnel HTTPS. Cette valeur sera remplacée par l'URL du backend
 * permanent avant la mise en production finale.
 */
globalThis.__CLINIC_API_URL__ = 'https://affiliate-floppy-unexpected-ampland.trycloudflare.com/api';
