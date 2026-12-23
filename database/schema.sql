-- =====================================================================
--  Projet : Gestion de la clinique (Génie Logiciel)
--  Fichier : database/schema.sql   (version 2 - alignée sur le MCD v1.1)
--  SGBD    : MySQL (WampServer) - moteur InnoDB, utf8mb4
--  Ce schéma ne contient aucune donnée réelle de patient.
--
--  Base : version 1 du chef (mêmes noms de tables et de colonnes),
--  complétée d'après le MCD v1.1. Changements par rapport à la v1 :
--   - utilisateurs : plusieurs rôles possibles (table utilisateur_roles,
--     la colonne role_id est supprimée) + lien optionnel patient/personnel
--   - personnel : matricule, téléphone, adresse, email, date d'embauche,
--     spécialité ; la colonne texte "service" est remplacée par les tables
--     services et personnel_services
--   - patients : utilisateur_id (compte optionnel)
--   - nouvelles tables : services, personnel_services, utilisateur_roles,
--     dossiers_medicaux, lignes_ordonnance, lignes_facture,
--     restaurations, materiels, materiel_operations
--   - rendez_vous : motif, date/rôle d'annulation, reprogrammation, et
--     interdiction de deux rendez-vous non annulés au même créneau
--   - consultations : motif et dossier_id
--   - produits : categorie, prix_achat, prix_vente
--   - sauvegardes : type_sauvegarde, date_verification
--   - journal_operations : colonne role
--   - materiels : categorie, localisation, prochaine_maintenance et états
--     (Fonctionnel / En maintenance / Hors service) alignés sur l'écran
--     Matériel ; nouvelle table materiel_operations (historique)
--  Usage : phpMyAdmin > onglet SQL > coller ce script > Exécuter
--          (à exécuter sur une base vide ; sans DROP).
-- =====================================================================

CREATE DATABASE IF NOT EXISTS clinique CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE clinique;

-- ---------------------------------------------------------------------
-- Utilisateurs et rôles
-- ---------------------------------------------------------------------
CREATE TABLE roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(60) NOT NULL UNIQUE,
  description VARCHAR(255) NULL
) ENGINE=InnoDB;

CREATE TABLE utilisateurs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom_complet VARCHAR(150) NOT NULL,
  login VARCHAR(100) NOT NULL UNIQUE,
  mot_de_passe_hash VARCHAR(255) NOT NULL,
  actif BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Un utilisateur a un ou plusieurs rôles (MCD, association 1)
CREATE TABLE utilisateur_roles (
  utilisateur_id INT NOT NULL,
  role_id INT NOT NULL,
  PRIMARY KEY (utilisateur_id, role_id),
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
  FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Services et personnel (médecins compris)
-- ---------------------------------------------------------------------
CREATE TABLE services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NULL
) ENGINE=InnoDB;

CREATE TABLE personnel (
  id INT AUTO_INCREMENT PRIMARY KEY,
  utilisateur_id INT NULL UNIQUE,
  matricule VARCHAR(30) NULL UNIQUE,
  nom_complet VARCHAR(150) NOT NULL,
  fonction VARCHAR(80) NOT NULL,
  specialite VARCHAR(80) NULL,
  telephone VARCHAR(30) NULL,
  adresse VARCHAR(255) NULL,
  email VARCHAR(120) NULL,
  date_embauche DATE NULL,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Un membre du personnel est affecté à un ou plusieurs services
CREATE TABLE personnel_services (
  personnel_id INT NOT NULL,
  service_id INT NOT NULL,
  PRIMARY KEY (personnel_id, service_id),
  FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Patients et dossiers médicaux
-- ---------------------------------------------------------------------
CREATE TABLE patients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  identifiant VARCHAR(40) NOT NULL UNIQUE,
  nom VARCHAR(80) NOT NULL,
  prenom VARCHAR(80) NOT NULL,
  date_naissance DATE NULL,
  sexe ENUM('F','M','Autre') NULL,
  telephone VARCHAR(30) NULL,
  adresse VARCHAR(255) NULL,
  utilisateur_id INT NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Un patient a exactement un dossier médical
CREATE TABLE dossiers_medicaux (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL UNIQUE,
  date_creation DATE NOT NULL,
  groupe_sanguin ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Rendez-vous, consultations, ordonnances
-- ---------------------------------------------------------------------
CREATE TABLE rendez_vous (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  medecin_id INT NOT NULL,
  date_rendez_vous DATE NOT NULL,
  heure TIME NOT NULL,
  motif VARCHAR(255) NULL,
  statut ENUM('Demandé','Confirmé','Annulation demandée','Annulé','Réalisé') NOT NULL DEFAULT 'Demandé',
  date_annulation DATETIME NULL,
  motif_annulation VARCHAR(255) NULL,
  role_annulation VARCHAR(60) NULL,
  annule_par INT NULL,
  -- ce rendez-vous remplace un rendez-vous annulé (reprogrammation)
  rendez_vous_remplace_id INT NULL UNIQUE,
  -- vaut NULL si le rendez-vous est annulé : un médecin ne peut pas avoir
  -- deux rendez-vous non annulés au même créneau
  creneau_actif DATETIME GENERATED ALWAYS AS (
    CASE WHEN statut = 'Annulé' THEN NULL
         ELSE TIMESTAMP(date_rendez_vous, heure) END
  ) STORED,
  UNIQUE KEY uq_agenda_medecin (medecin_id, creneau_actif),
  FOREIGN KEY (patient_id) REFERENCES patients(id),
  FOREIGN KEY (medecin_id) REFERENCES personnel(id),
  FOREIGN KEY (annule_par) REFERENCES utilisateurs(id) ON DELETE SET NULL,
  FOREIGN KEY (rendez_vous_remplace_id) REFERENCES rendez_vous(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE consultations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rendez_vous_id INT NOT NULL UNIQUE,
  patient_id INT NOT NULL,
  medecin_id INT NOT NULL,
  dossier_id INT NOT NULL,
  motif VARCHAR(255) NULL,
  observations TEXT NULL,
  diagnostic TEXT NULL,
  date_consultation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (rendez_vous_id) REFERENCES rendez_vous(id),
  FOREIGN KEY (patient_id) REFERENCES patients(id),
  FOREIGN KEY (medecin_id) REFERENCES personnel(id),
  FOREIGN KEY (dossier_id) REFERENCES dossiers_medicaux(id)
) ENGINE=InnoDB;

CREATE TABLE ordonnances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  consultation_id INT NOT NULL,
  date_ordonnance DATE NOT NULL,
  FOREIGN KEY (consultation_id) REFERENCES consultations(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Pharmacie et stocks
-- ---------------------------------------------------------------------
CREATE TABLE produits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(60) NOT NULL UNIQUE,
  nom VARCHAR(150) NOT NULL,
  categorie VARCHAR(80) NULL,
  prix_achat DECIMAL(12,2) NOT NULL DEFAULT 0,
  prix_vente DECIMAL(12,2) NOT NULL DEFAULT 0,
  seuil_alerte INT NOT NULL DEFAULT 0,
  CHECK (prix_achat >= 0 AND prix_vente >= 0)
) ENGINE=InnoDB;

CREATE TABLE lots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  produit_id INT NOT NULL,
  numero_lot VARCHAR(80) NOT NULL,
  quantite INT NOT NULL DEFAULT 0,
  date_peremption DATE NOT NULL,
  CHECK (quantite >= 0),
  FOREIGN KEY (produit_id) REFERENCES produits(id)
) ENGINE=InnoDB;

CREATE TABLE mouvements_stock (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lot_id INT NOT NULL,
  type_mouvement ENUM('Entrée','Sortie') NOT NULL,
  quantite INT NOT NULL,
  motif VARCHAR(255) NOT NULL,
  utilisateur_id INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (quantite > 0),
  FOREIGN KEY (lot_id) REFERENCES lots(id),
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Lignes d'une ordonnance (table demandée pour le module ordonnances)
CREATE TABLE lignes_ordonnance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ordonnance_id INT NOT NULL,
  produit_id INT NOT NULL,
  designation VARCHAR(150) NOT NULL,
  duree VARCHAR(60) NULL,
  quantite INT NOT NULL,
  CHECK (quantite > 0),
  FOREIGN KEY (ordonnance_id) REFERENCES ordonnances(id) ON DELETE CASCADE,
  FOREIGN KEY (produit_id) REFERENCES produits(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Facturation et paiements
-- ---------------------------------------------------------------------
CREATE TABLE factures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  reference VARCHAR(60) NOT NULL UNIQUE,
  statut ENUM('Impayée','Partielle','Payée') NOT NULL DEFAULT 'Impayée',
  montant_total DECIMAL(12,2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (montant_total >= 0),
  FOREIGN KEY (patient_id) REFERENCES patients(id)
) ENGINE=InnoDB;

-- produit_id est NULL pour un acte médical (consultation, etc.)
CREATE TABLE lignes_facture (
  id INT AUTO_INCREMENT PRIMARY KEY,
  facture_id INT NOT NULL,
  produit_id INT NULL,
  libelle VARCHAR(150) NOT NULL,
  quantite INT NOT NULL DEFAULT 1,
  prix_unitaire DECIMAL(12,2) NOT NULL,
  CHECK (quantite > 0 AND prix_unitaire >= 0),
  FOREIGN KEY (facture_id) REFERENCES factures(id) ON DELETE CASCADE,
  FOREIGN KEY (produit_id) REFERENCES produits(id)
) ENGINE=InnoDB;

CREATE TABLE paiements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  facture_id INT NOT NULL,
  montant DECIMAL(12,2) NOT NULL,
  mode ENUM('Espèces','Orange Money') NOT NULL,
  reference_transaction VARCHAR(120) NULL,
  statut ENUM('En attente','Vérifié','Refusé') NOT NULL DEFAULT 'En attente',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (montant > 0),
  FOREIGN KEY (facture_id) REFERENCES factures(id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Journal, sauvegardes, matériel
-- ---------------------------------------------------------------------
CREATE TABLE journal_operations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  utilisateur_id INT NULL,
  role VARCHAR(60) NULL,
  operation VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE sauvegardes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fichier VARCHAR(255) NOT NULL,
  type_sauvegarde ENUM('Automatique','Manuelle') NOT NULL DEFAULT 'Manuelle',
  statut ENUM('Créée','Vérifiée','Échouée','Restaurée') NOT NULL DEFAULT 'Créée',
  date_verification DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  utilisateur_id INT NULL,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE restaurations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sauvegarde_id INT NOT NULL,
  motif VARCHAR(255) NULL,
  resultat VARCHAR(255) NULL,
  utilisateur_id INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (sauvegarde_id) REFERENCES sauvegardes(id),
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- États et champs alignés sur l'écran Matériel (nom, catégorie, localisation, maintenance)
CREATE TABLE materiels (
  id INT AUTO_INCREMENT PRIMARY KEY,
  designation VARCHAR(150) NOT NULL,
  categorie VARCHAR(80) NULL,
  localisation VARCHAR(120) NULL,
  etat ENUM('Fonctionnel','En maintenance','Hors service') NOT NULL DEFAULT 'Fonctionnel',
  prochaine_maintenance DATE NULL,
  date_enregistrement DATE NOT NULL
) ENGINE=InnoDB;

-- Historique des opérations sur le matériel (« Dernières opérations » de l'écran)
CREATE TABLE materiel_operations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  materiel_id INT NOT NULL,
  action VARCHAR(255) NOT NULL,
  utilisateur_id INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (materiel_id) REFERENCES materiels(id) ON DELETE CASCADE,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Données de base : les 7 rôles du cahier des charges
-- ---------------------------------------------------------------------
INSERT INTO roles (nom, description) VALUES
 ('Directeur général',        'Supervision en lecture seule, sans accès aux données médicales'),
 ('Administrateur',           'Comptes, rôles, personnel, services, matériel, sauvegardes, journal'),
 ('Médecin',                  'Consultations, ordonnances, dossiers médicaux en lecture'),
 ('Personnel d''accueil',     'Enregistrement des patients et gestion des rendez-vous'),
 ('Responsable de pharmacie', 'Produits, lots, mouvements de stock'),
 ('Personnel financier',      'Factures, paiements et reçus'),
 ('Patient',                  'Prise et annulation de ses propres rendez-vous');
