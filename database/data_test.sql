-- =====================================================================
--  Données de TEST (fictives) - à exécuter APRÈS schema.sql
--  Aucune donnée réelle. Les "mots de passe" ne sont PAS de vrais hachages.
-- =====================================================================
USE clinique;

INSERT INTO utilisateurs (nom_complet, login, mot_de_passe_hash) VALUES
 ('Administrateur test', 'admin',      'HASH_TEST_admin'),
 ('Directeur test',      'dg',         'HASH_TEST_dg'),
 ('Dr Aliou Diallo',     'dr.diallo',  'HASH_TEST_diallo'),
 ('Dr Fatoumata Camara', 'dr.camara',  'HASH_TEST_camara'),
 ('Accueil test',        'accueil1',   'HASH_TEST_accueil'),
 ('Pharmacie test',      'pharmacie1', 'HASH_TEST_pharma'),
 ('Finance test',        'finance1',   'HASH_TEST_finance');

-- rôles : 1 DG, 2 Admin, 3 Médecin, 4 Accueil, 5 Pharmacie, 6 Financier, 7 Patient
INSERT INTO utilisateur_roles (utilisateur_id, role_id) VALUES
 (1,2), (2,1), (3,3), (4,3), (5,4), (6,5), (7,6);

INSERT INTO services (nom, description) VALUES
 ('Médecine générale', 'Consultations générales'),
 ('Pédiatrie',         'Soins des enfants'),
 ('Maternité',         'Suivi des grossesses et accouchements');

INSERT INTO personnel (utilisateur_id, matricule, nom_complet, fonction, specialite, telephone, date_embauche) VALUES
 (3, 'MED-001', 'Dr Aliou Diallo',     'Médecin', 'Médecine générale', '620000001', '2022-03-01'),
 (4, 'MED-002', 'Dr Fatoumata Camara', 'Médecin', 'Pédiatrie',         '620000002', '2023-06-15');

INSERT INTO personnel_services (personnel_id, service_id) VALUES (1,1), (2,2), (2,3);

INSERT INTO patients (identifiant, nom, prenom, date_naissance, sexe, telephone, adresse) VALUES
 ('PAT-0001', 'Bah',   'Mariama',  '1995-04-12', 'F', '620100001', 'Mamou, quartier Poudrière'),
 ('PAT-0002', 'Sow',   'Ibrahima', '1988-11-03', 'M', '620100002', 'Mamou, quartier Petel'),
 ('PAT-0003', 'Barry', 'Aissatou', '2018-07-21', 'F', '620100003', 'Mamou, quartier Dubréka');

INSERT INTO dossiers_medicaux (patient_id, date_creation, groupe_sanguin) VALUES
 (1, '2026-12-01', 'O+'), (2, '2026-12-01', 'A+'), (3, '2026-12-02', NULL);

-- 1 réalisé, 2 confirmé, 3 annulé puis remplacé par le 4
INSERT INTO rendez_vous (patient_id, medecin_id, date_rendez_vous, heure, motif, statut) VALUES
 (1, 1, '2026-12-10', '09:00', 'Fièvre et maux de tête', 'Réalisé'),
 (2, 1, '2027-01-12', '10:30', 'Contrôle',               'Confirmé'),
 (3, 2, '2027-01-14', '08:30', 'Vaccination',            'Demandé');

UPDATE rendez_vous
   SET statut = 'Annulé', date_annulation = '2026-12-18 14:00:00',
       motif_annulation = 'Patient indisponible', role_annulation = 'Personnel d''accueil',
       annule_par = 5
 WHERE id = 3;

INSERT INTO rendez_vous (patient_id, medecin_id, date_rendez_vous, heure, motif, statut, rendez_vous_remplace_id) VALUES
 (3, 2, '2027-01-15', '08:30', 'Vaccination', 'Confirmé', 3);

INSERT INTO consultations (rendez_vous_id, patient_id, medecin_id, dossier_id, motif, observations, diagnostic) VALUES
 (1, 1, 1, 1, 'Fièvre et maux de tête', 'Température 38,5 °C', 'Paludisme simple (donnée fictive)');

INSERT INTO ordonnances (consultation_id, date_ordonnance) VALUES (1, '2026-12-10');

INSERT INTO produits (reference, nom, categorie, prix_achat, prix_vente, seuil_alerte) VALUES
 ('PRD-001', 'Paracétamol 500 mg',        'Antalgique',    500,  1000, 50),
 ('PRD-002', 'Artéméther-luméfantrine',   'Antipaludique', 8000, 12000, 20),
 ('PRD-003', 'Sérum physiologique',       'Soluté',        2000,  3500, 30);

INSERT INTO lots (produit_id, numero_lot, quantite, date_peremption) VALUES
 (1, 'L-PARA-01', 200, '2028-06-30'),
 (2, 'L-ARTE-01',  59, '2027-12-31'),
 (3, 'L-SERU-01',  15, '2028-03-31');

INSERT INTO mouvements_stock (lot_id, type_mouvement, quantite, motif, utilisateur_id) VALUES
 (1, 'Entrée', 200, 'Réception initiale', 6),
 (2, 'Entrée',  60, 'Réception initiale', 6),
 (3, 'Entrée',  15, 'Réception initiale', 6),
 (2, 'Sortie',   1, 'Vente - ordonnance n° 1', 6);

INSERT INTO lignes_ordonnance (ordonnance_id, produit_id, designation, duree, quantite) VALUES
 (1, 2, 'Artéméther-luméfantrine, 2 fois par jour', '3 jours', 1),
 (1, 1, 'Paracétamol 500 mg, si fièvre',            '5 jours', 10);

INSERT INTO factures (patient_id, reference, statut, montant_total) VALUES
 (1, 'FAC-2026-0001', 'Partielle', 62000);

INSERT INTO lignes_facture (facture_id, produit_id, libelle, quantite, prix_unitaire) VALUES
 (1, NULL, 'Consultation générale',   1, 50000),
 (1, 2,    'Artéméther-luméfantrine', 1, 12000);

INSERT INTO paiements (facture_id, montant, mode, reference_transaction, statut) VALUES
 (1, 30000, 'Espèces', 'REC-0001', 'Vérifié');

INSERT INTO materiels (designation, categorie, localisation, etat, prochaine_maintenance, date_enregistrement) VALUES
 ('Tensiomètre électronique', 'Diagnostic', 'Consultation 2', 'Fonctionnel',    '2027-03-01', '2026-11-20'),
 ('Microscope',               'Diagnostic', 'Laboratoire',    'En maintenance', '2027-01-15', '2026-11-20');

INSERT INTO materiel_operations (materiel_id, action, utilisateur_id) VALUES
 (1, 'Équipement enregistré', 1),
 (2, 'Passage en maintenance', 1);

INSERT INTO sauvegardes (fichier, type_sauvegarde, statut, date_verification, utilisateur_id) VALUES
 ('sauvegardes/clinique_2026-12-19.sql', 'Manuelle', 'Vérifiée', '2026-12-19 18:00:00', 1);

INSERT INTO restaurations (sauvegarde_id, motif, resultat, utilisateur_id) VALUES
 (1, 'Test de restauration', 'Réussie', 1);

INSERT INTO journal_operations (utilisateur_id, role, operation) VALUES
 (1, 'Administrateur', 'Connexion'),
 (3, 'Médecin',        'Création d''une consultation');
