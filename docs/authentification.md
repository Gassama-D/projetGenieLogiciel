# Authentification réelle

Le backend expose désormais une authentification reliée aux tables `utilisateurs`, `roles` et `utilisateur_roles`.

## Parcours

1. `POST /api/auth/register` crée une demande de compte inactive.
2. Un administrateur active le compte avec `PATCH /api/auth/users/:id/activate`.
3. `POST /api/auth/login` vérifie l'identifiant et le mot de passe.
4. L'API retourne un jeton signé valable huit heures.
5. Le frontend conserve le jeton dans la session du navigateur et l'envoie dans `Authorization: Bearer <token>`.

Les mots de passe sont hachés avec `scrypt` et ne sont jamais stockés en clair. La clé `AUTH_SECRET` doit être longue, aléatoire et fournie par l'environnement ; elle ne doit jamais être commitée.

## Test rapide

```powershell
$env:AUTH_SECRET = "une-cle-locale-longue-et-aleatoire"
Invoke-RestMethod -Method Post http://localhost:3000/api/auth/register `
  -ContentType "application/json" `
  -Body (@{ name = "Test Clinique"; login = "test.clinique"; password = "MotDePasse!2026"; role = "Personnel d’accueil" } | ConvertTo-Json)
```

La réponse indique que le compte attend l'activation par un administrateur. Il faut ensuite se connecter avec les identifiants propres au compte, jamais avec un compte de démonstration.

Lorsqu'une demande porte sur le rôle `Médecin`, une fiche minimale est créée
automatiquement dans `personnel` avec le même `utilisateur_id`. L'administrateur
peut ensuite compléter la spécialité, le téléphone et les services du médecin.
Une demande `Patient` doit encore être rattachée au dossier patient correspondant
avant de pouvoir prendre un rendez-vous.
