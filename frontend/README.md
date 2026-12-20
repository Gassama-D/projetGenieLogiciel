# Frontend

Le fichier HTML de démonstration fourni par l'équipe peut être copié dans `public/`. Les fonctionnalités seront ensuite déplacées une par une vers les modules de `src/modules/`.

Chaque module doit regrouper son affichage, ses appels de service et ses règles d'interface. Les appels réseau communs vont dans `src/services/`.

## Partie coordination

Le socle frontend contient déjà la connexion de démonstration, le tableau de bord,
la gestion visuelle des utilisateurs et le journal des opérations. Les menus sont
filtrés selon le rôle connecté afin que chaque profil ne voie que ses espaces.

Pour tester localement, ouvrez `public/index.html` avec Live Preview puis utilisez
`admin / demo1234` (ou `medecin / demo1234`, `reception / demo1234`, `finance / demo1234`). Les données
affichées sont temporaires et seront remplacées par les réponses de l'API.
