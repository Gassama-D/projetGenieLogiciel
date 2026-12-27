\# RAPPORT DE VALIDATION DE LA BASE DE DONNÉES

\## Projet : Clinique TOURE



\*\*Date :\*\* 27 décembre 2026  

\*\*Système :\*\* MySQL 8.4.7  

\*\*Base vérifiée :\*\* clinique



\### 1. Structure

\- 23 tables vérifiées.

\- Toutes les tables utilisent InnoDB.

\- Encodage : utf8mb4.

\- Interclassement : utf8mb4\_unicode\_ci.

\- 31 clés étrangères.



\### 2. Données

\- 65 enregistrements au total.

\- 7 contrôles de relations effectués.

\- Aucune ligne orpheline détectée.



\### 3. Test de restauration

Une sauvegarde a été importée dans une base de test nommée clinique\_import\_test.



Résultats :

\- 23 tables restaurées.

\- Nombre d'enregistrements identique dans chaque table.

\- 31 clés étrangères retrouvées.

\- Import effectué sans erreur.



\### 4. Tests automatisés

\- Vérification de la base : 15 contrôles réussis, 0 échec.

\- Délivrance des ordonnances : 14 contrôles réussis, 0 échec.



\### 5. Conclusion

La structure de la base de données a été vérifiée sur MySQL 8.4.7. Les tests réalisés sont concluants.



La sauvegarde contenant potentiellement des données sensibles n'est pas publiée sur GitHub.

