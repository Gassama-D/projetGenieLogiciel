# Frontend

Le fichier HTML de démonstration fourni par l'équipe peut être copié dans `public/`. Les fonctionnalités seront ensuite déplacées une par une vers les modules de `src/modules/`.

Chaque module doit regrouper son affichage, ses appels de service et ses règles d'interface. Les appels réseau communs vont dans `src/services/`.

## Partie coordination

Le socle frontend contient déjà l'écran de connexion, le tableau de bord,
la gestion visuelle des utilisateurs et le journal des opérations. Les menus sont
filtrés selon le rôle connecté afin que chaque profil ne voie que ses espaces.

Pour tester localement, ouvrez `public/index.html` avec Live Preview. La connexion
doit utiliser un compte réel créé par l'API et activé par un administrateur ; aucun
identifiant de démonstration n'est affiché ni fourni dans le frontend.

## Tests automatisés

Depuis ce dossier :

```bash
npm install
npm test
```

Les tests utilisent `jsdom` et un faux serveur afin de vérifier les parcours
médicaux sans modifier la base de données. Le mode API du navigateur peut être
activé ponctuellement avec `localStorage.setItem('clinicApi', '1')` dans la
console, le temps de vérifier la communication avec le backend.
