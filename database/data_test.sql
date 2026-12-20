-- =====================================================================
--  Données de TEST (fictives) - à exécuter APRÈS schema.sql
--  Aucune donnée réelle : noms, mots de passe et montants sont inventés.
--  Les mots de passe ci-dessous ne sont PAS de vrais hachages : ils servent
--  seulement à remplir la colonne. Le backend créera de vrais hachages.
-- =====================================================================

USE clinique;

-- Utilisateurs (id 1 à 7)
INSERT INTO utilisateur (login, mot_de_passe_hache, statut) VALUES
 ('admin',       'HASH_TEST_admin',    'Actif'),
 ('dg',          'HASH_TEST_dg',       'Actif'),
 ('dr.diallo',   'HASH_TEST_diallo',   'Actif'),
 ('dr.camara',   'HASH_TEST_camara',   'Actif'),
 ('accueil1',    'HASH_TEST_accueil',  'Actif'),
 ('pharmacie1',  'HASH_TEST_pharma',   'Actif'),
 ('finance1',    'HASH_TEST_finance',  'Actif');

-- Rôles des utilisateurs (rôles : 1 DG, 2 Admin, 3 Médecin, 4 Accueil,
-- 5 Pharmacie, 6 Financier, 7 Patient)
INSERT INTO utilisateur_role (id_utilisateur, id_role) VALUES
 (1,2), (2,1), (3,3), (4,3), (5,4), (6,5), (7,6);

-- Services
INSERT INTO service (nom, description) VALUES
 ('Médecine générale', 'Consultations générales'),
 ('Pédiatrie',         'Soins des enfants'),
 ('Maternité',         'Suivi des grossesses et accouchements');

-- Médecins (liés aux comptes dr.diallo et dr.camara)
INSERT INTO medecin (matricule, nom, prenom, sexe, telephone, fonction, date_embauche, specialite, id_utilisateur) VALUES
 ('MED-001', 'Diallo', 'Aliou',   'M', '620000001', 'Médecin', '2022-03-01', 'Médecine générale', 3),
 ('MED-002', 'Camara', 'Fatoumata','F', '620000002', 'Médecin', '2023-06-15', 'Pédiatrie',         4);

INSERT INTO medecin_service (id_medecin, id_service) VALUES
 (1,1), (2,2), (2,3);

-- Patients et dossiers médicaux
INSERT INTO patient (code_patient, nom, prenom, date_naissance, sexe, telephone, adresse) VALUES
 ('PAT-0001', 'Bah',   'Mariama', '1995-04-12', 'F', '620100001', 'Mamou, quartier Poudrière'),
 ('PAT-0002', 'Sow',   'Ibrahima','1988-11-03', 'M', '620100002', 'Mamou, quartier Petel'),
 ('PAT-0003', 'Barry', 'Aissatou','2018-07-21', 'F', '620100003', 'Mamou, quartier Dubréka');

INSERT INTO dossier_medical (date_creation, groupe_sanguin, id_patient) VALUES
 ('2026-12-01', 'O+', 1),
 ('2026-12-01', 'A+', 2),
 ('2026-12-02', NULL, 3);

-- Rendez-vous
-- 1 : réalisé (avec consultation) ; 2 : confirmé ; 3 : annulé ; 4 : remplace le 3
INSERT INTO rendez_vous (date_rdv, heure_rdv, motif, statut, id_patient, id_medecin) VALUES
 ('2026-12-10', '09:00', 'Fièvre et maux de tête', 'Réalisé',  1, 1),
 ('2027-01-12', '10:30', 'Contrôle',               'Confirmé', 2, 1),
 ('2027-01-14', '08:30', 'Vaccination',            'Demandé',  3, 2);

UPDATE rendez_vous
   SET statut = 'Annulé',
       date_annulation = '2026-12-18 14:00:00',
       motif_annulation = 'Patient indisponible',
       role_annulation = 'Patient',
       id_utilisateur_annulation = 5
 WHERE id_rdv = 3;

INSERT INTO rendez_vous (date_rdv, heure_rdv, motif, statut, id_patient, id_medecin, id_rdv_remplace) VALUES
 ('2027-01-15', '08:30', 'Vaccination', 'Confirmé', 3, 2, 3);

-- Consultation du rendez-vous 1, puis ordonnance
INSERT INTO consultation (date_consultation, motif, observations, diagnostic, id_rdv, id_medecin, id_dossier) VALUES
 ('2026-12-10', 'Fièvre et maux de tête', 'Température 38,5 °C', 'Paludisme simple (donnée fictive)', 1, 1, 1);

INSERT INTO ordonnance (date_ordonnance, id_consultation) VALUES ('2026-12-10', 1);

-- Produits, lots, mouvements de stock
INSERT INTO produit (designation, categorie, prix_achat, prix_vente, alerte) VALUES
 ('Paracétamol 500 mg', 'Antalgique',    500,  1000, 50),
 ('Artéméther-luméfantrine', 'Antipaludique', 8000, 12000, 20),
 ('Sérum physiologique', 'Soluté',       2000,  3500, 30);

INSERT INTO lot (date_peremption, quantite, id_produit) VALUES
 ('2028-06-30', 200, 1),
 ('2027-12-31',  60, 2),
 ('2028-03-31',  15, 3);

INSERT INTO mouvement_stock (type_mouvement, quantite, motif, id_lot) VALUES
 ('Entrée', 200, 'Réception initiale',        1),
 ('Entrée',  60, 'Réception initiale',        2),
 ('Entrée',  15, 'Réception initiale',        3),
 ('Sortie',   1, 'Vente - ordonnance n° 1',   2);

UPDATE lot SET quantite = 59 WHERE id_lot = 2;

INSERT INTO ligne_ordonnance (designation, duree, quantite, id_ordonnance, id_produit) VALUES
 ('Artéméther-luméfantrine, 2 fois par jour', '3 jours', 1, 1, 2),
 ('Paracétamol 500 mg, si fièvre',            '5 jours', 10, 1, 1);

-- Facture, lignes (une avec produit, une sans = acte médical), paiement partiel
INSERT INTO facture (reference, date_facture, montant_total, statut, id_patient) VALUES
 ('FAC-2026-0001', '2026-12-10', 62000, 'Partielle', 1);

INSERT INTO ligne_facture (libelle, quantite, prix_unitaire, id_facture, id_produit) VALUES
 ('Consultation générale',       1, 50000, 1, NULL),
 ('Artéméther-luméfantrine',     1, 12000, 1, 2);

INSERT INTO paiement (date_paiement, montant, mode, reference, statut, id_facture) VALUES
 ('2026-12-10 11:00:00', 30000, 'Espèces', 'REC-0001', 'Vérifié', 1);

-- Matériel, sauvegarde, restauration, journal
INSERT INTO materiel (designation, etat, date_enregistrement) VALUES
 ('Tensiomètre électronique', 'Bon état', '2026-11-20'),
 ('Microscope',               'À réparer', '2026-11-20');

INSERT INTO sauvegarde (type_sauvegarde, emplacement, statut, date_verification) VALUES
 ('Manuelle', 'sauvegardes/clinique_2026-12-19.sql', 'Disponible', '2026-12-19 18:00:00');

INSERT INTO restauration (motif, resultat, id_sauvegarde) VALUES
 ('Test de restauration', 'Réussie', 1);

INSERT INTO journal (role, operation, id_utilisateur) VALUES
 ('Administrateur', 'Connexion', 1),
 ('Médecin',        'Création d''une consultation', 3);
