-- =====================================================================
--  Projet : Gestion de la clinique (Génie Logiciel)
--  Fichier : database/schema.sql
--  SGBD    : MySQL (WampServer) - moteur InnoDB, jeu de caractères utf8mb4
--  Source  : MCD Clinique v1.1 + Cahier des charges v1.1
--  Usage   : phpMyAdmin > onglet "SQL" > coller ce script > Exécuter
-- =====================================================================

DROP DATABASE IF EXISTS clinique;
CREATE DATABASE clinique
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE clinique;

-- ---------------------------------------------------------------------
-- 1. UTILISATEURS ET RÔLES
-- ---------------------------------------------------------------------

CREATE TABLE role (
    id_role      INT UNSIGNED NOT NULL AUTO_INCREMENT,
    libelle      VARCHAR(60)  NOT NULL,
    description  VARCHAR(255) NULL,
    PRIMARY KEY (id_role),
    UNIQUE KEY uq_role_libelle (libelle)
) ENGINE=InnoDB;

CREATE TABLE utilisateur (
    id_utilisateur     INT UNSIGNED NOT NULL AUTO_INCREMENT,
    login              VARCHAR(60)  NOT NULL,
    mot_de_passe_hache VARCHAR(255) NOT NULL,            -- jamais en clair
    statut             ENUM('Actif','Inactif') NOT NULL DEFAULT 'Actif',
    date_creation      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_utilisateur),
    UNIQUE KEY uq_utilisateur_login (login)
) ENGINE=InnoDB;

-- Association 1 : un utilisateur a un ou plusieurs rôles (N-N)
CREATE TABLE utilisateur_role (
    id_utilisateur INT UNSIGNED NOT NULL,
    id_role        INT UNSIGNED NOT NULL,
    PRIMARY KEY (id_utilisateur, id_role),
    CONSTRAINT fk_ur_utilisateur FOREIGN KEY (id_utilisateur)
        REFERENCES utilisateur (id_utilisateur) ON DELETE CASCADE,
    CONSTRAINT fk_ur_role FOREIGN KEY (id_role)
        REFERENCES role (id_role) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. PERSONNEL MÉDICAL ET SERVICES
-- ---------------------------------------------------------------------

CREATE TABLE service (
    id_service   INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nom          VARCHAR(100) NOT NULL,
    description  VARCHAR(255) NULL,
    PRIMARY KEY (id_service),
    UNIQUE KEY uq_service_nom (nom)
) ENGINE=InnoDB;

CREATE TABLE medecin (
    id_medecin     INT UNSIGNED NOT NULL AUTO_INCREMENT,
    matricule      VARCHAR(30)  NOT NULL,
    nom            VARCHAR(80)  NOT NULL,
    prenom         VARCHAR(80)  NOT NULL,
    sexe           ENUM('M','F') NOT NULL,
    telephone      VARCHAR(25)  NULL,
    adresse        VARCHAR(255) NULL,
    email          VARCHAR(120) NULL,
    fonction       VARCHAR(80)  NULL,
    date_embauche  DATE         NULL,
    specialite     VARCHAR(80)  NULL,
    id_utilisateur INT UNSIGNED NULL,                    -- association 2 (0,1)
    PRIMARY KEY (id_medecin),
    UNIQUE KEY uq_medecin_matricule (matricule),
    UNIQUE KEY uq_medecin_utilisateur (id_utilisateur),
    CONSTRAINT fk_medecin_utilisateur FOREIGN KEY (id_utilisateur)
        REFERENCES utilisateur (id_utilisateur) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Association 4 : un médecin est affecté à un ou plusieurs services (N-N)
CREATE TABLE medecin_service (
    id_medecin INT UNSIGNED NOT NULL,
    id_service INT UNSIGNED NOT NULL,
    PRIMARY KEY (id_medecin, id_service),
    CONSTRAINT fk_ms_medecin FOREIGN KEY (id_medecin)
        REFERENCES medecin (id_medecin) ON DELETE CASCADE,
    CONSTRAINT fk_ms_service FOREIGN KEY (id_service)
        REFERENCES service (id_service) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. PATIENTS ET DOSSIERS MÉDICAUX
-- ---------------------------------------------------------------------

CREATE TABLE patient (
    id_patient     INT UNSIGNED NOT NULL AUTO_INCREMENT,
    code_patient   VARCHAR(30)  NOT NULL,
    nom            VARCHAR(80)  NOT NULL,
    prenom         VARCHAR(80)  NOT NULL,
    date_naissance DATE         NOT NULL,
    sexe           ENUM('M','F') NOT NULL,
    telephone      VARCHAR(25)  NULL,
    adresse        VARCHAR(255) NULL,
    id_utilisateur INT UNSIGNED NULL,                    -- association 3 (0,1)
    PRIMARY KEY (id_patient),
    UNIQUE KEY uq_patient_code (code_patient),
    UNIQUE KEY uq_patient_utilisateur (id_utilisateur),
    CONSTRAINT fk_patient_utilisateur FOREIGN KEY (id_utilisateur)
        REFERENCES utilisateur (id_utilisateur) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Association 5 : un patient = exactement un dossier médical (1,1)-(1,1)
CREATE TABLE dossier_medical (
    id_dossier    INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date_creation DATE         NOT NULL,
    groupe_sanguin ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') NULL,
    id_patient    INT UNSIGNED NOT NULL,
    PRIMARY KEY (id_dossier),
    UNIQUE KEY uq_dossier_patient (id_patient),
    CONSTRAINT fk_dossier_patient FOREIGN KEY (id_patient)
        REFERENCES patient (id_patient) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. RENDEZ-VOUS, CONSULTATIONS, ORDONNANCES
-- ---------------------------------------------------------------------

CREATE TABLE rendez_vous (
    id_rdv        INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date_rdv      DATE         NOT NULL,
    heure_rdv     TIME         NOT NULL,
    motif         VARCHAR(255) NULL,
    statut        ENUM('Demandé','Confirmé','Annulation demandée','Annulé','Réalisé')
                  NOT NULL DEFAULT 'Demandé',
    -- annulation (un rendez-vous annulé n'est jamais supprimé)
    date_annulation   DATETIME     NULL,
    motif_annulation  VARCHAR(255) NULL,
    role_annulation   VARCHAR(60)  NULL,
    id_utilisateur_annulation INT UNSIGNED NULL,         -- association 22
    -- reprogrammation : ce rendez-vous remplace un rendez-vous annulé (23)
    id_rdv_remplace   INT UNSIGNED NULL,
    id_patient    INT UNSIGNED NOT NULL,                 -- association 6
    id_medecin    INT UNSIGNED NOT NULL,                 -- association 7
    -- Un médecin ne peut pas avoir deux rendez-vous NON annulés au même
    -- créneau : cette colonne vaut NULL quand le rendez-vous est annulé,
    -- et NULL est ignoré par l'index UNIQUE.
    creneau_actif DATETIME GENERATED ALWAYS AS (
        CASE WHEN statut = 'Annulé' THEN NULL
             ELSE TIMESTAMP(date_rdv, heure_rdv) END
    ) STORED,
    PRIMARY KEY (id_rdv),
    UNIQUE KEY uq_rdv_agenda_medecin (id_medecin, creneau_actif),
    UNIQUE KEY uq_rdv_remplace (id_rdv_remplace),
    KEY idx_rdv_patient (id_patient),
    KEY idx_rdv_date (date_rdv),
    CONSTRAINT fk_rdv_patient FOREIGN KEY (id_patient)
        REFERENCES patient (id_patient) ON DELETE RESTRICT,
    CONSTRAINT fk_rdv_medecin FOREIGN KEY (id_medecin)
        REFERENCES medecin (id_medecin) ON DELETE RESTRICT,
    CONSTRAINT fk_rdv_annulation_utilisateur FOREIGN KEY (id_utilisateur_annulation)
        REFERENCES utilisateur (id_utilisateur) ON DELETE SET NULL,
    CONSTRAINT fk_rdv_remplace FOREIGN KEY (id_rdv_remplace)
        REFERENCES rendez_vous (id_rdv) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Association 8 : un rendez-vous donne lieu à 0 ou 1 consultation
CREATE TABLE consultation (
    id_consultation INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date_consultation DATE      NOT NULL,
    motif           VARCHAR(255) NULL,
    observations    TEXT         NULL,
    diagnostic      TEXT         NULL,
    id_rdv          INT UNSIGNED NOT NULL,               -- association 8
    id_medecin      INT UNSIGNED NOT NULL,               -- association 9
    id_dossier      INT UNSIGNED NOT NULL,               -- association 10
    PRIMARY KEY (id_consultation),
    UNIQUE KEY uq_consultation_rdv (id_rdv),
    KEY idx_consultation_dossier (id_dossier),
    CONSTRAINT fk_consultation_rdv FOREIGN KEY (id_rdv)
        REFERENCES rendez_vous (id_rdv) ON DELETE RESTRICT,
    CONSTRAINT fk_consultation_medecin FOREIGN KEY (id_medecin)
        REFERENCES medecin (id_medecin) ON DELETE RESTRICT,
    CONSTRAINT fk_consultation_dossier FOREIGN KEY (id_dossier)
        REFERENCES dossier_medical (id_dossier) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE ordonnance (
    id_ordonnance   INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date_ordonnance DATE         NOT NULL,
    id_consultation INT UNSIGNED NOT NULL,               -- association 11
    PRIMARY KEY (id_ordonnance),
    KEY idx_ordonnance_consultation (id_consultation),
    CONSTRAINT fk_ordonnance_consultation FOREIGN KEY (id_consultation)
        REFERENCES consultation (id_consultation) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. PHARMACIE ET STOCKS
-- ---------------------------------------------------------------------

CREATE TABLE produit (
    id_produit   INT UNSIGNED NOT NULL AUTO_INCREMENT,
    designation  VARCHAR(150) NOT NULL,
    categorie    VARCHAR(80)  NULL,
    prix_achat   DECIMAL(12,2) NOT NULL DEFAULT 0,
    prix_vente   DECIMAL(12,2) NOT NULL DEFAULT 0,
    alerte       INT UNSIGNED NOT NULL DEFAULT 0,        -- seuil d'alerte de stock
    PRIMARY KEY (id_produit),
    CONSTRAINT ck_produit_prix CHECK (prix_achat >= 0 AND prix_vente >= 0)
) ENGINE=InnoDB;

CREATE TABLE lot (
    id_lot          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date_peremption DATE         NOT NULL,
    quantite        INT UNSIGNED NOT NULL DEFAULT 0,     -- jamais négative
    id_produit      INT UNSIGNED NOT NULL,               -- association 13
    PRIMARY KEY (id_lot),
    KEY idx_lot_produit (id_produit),
    CONSTRAINT fk_lot_produit FOREIGN KEY (id_produit)
        REFERENCES produit (id_produit) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE mouvement_stock (
    id_mouvement   INT UNSIGNED NOT NULL AUTO_INCREMENT,
    type_mouvement ENUM('Entrée','Sortie') NOT NULL,
    quantite       INT UNSIGNED NOT NULL,
    date_mouvement DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    motif          VARCHAR(255) NULL,                    -- ex. « Vente » + n° d'ordonnance
    id_lot         INT UNSIGNED NOT NULL,                -- association 14
    PRIMARY KEY (id_mouvement),
    KEY idx_mouvement_lot (id_lot),
    CONSTRAINT ck_mouvement_quantite CHECK (quantite > 0),
    CONSTRAINT fk_mouvement_lot FOREIGN KEY (id_lot)
        REFERENCES lot (id_lot) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE ligne_ordonnance (
    id_ligne_ord  INT UNSIGNED NOT NULL AUTO_INCREMENT,
    designation   VARCHAR(150) NOT NULL,
    duree         VARCHAR(60)  NULL,
    quantite      INT UNSIGNED NOT NULL,
    id_ordonnance INT UNSIGNED NOT NULL,                 -- association 12
    id_produit    INT UNSIGNED NOT NULL,                 -- association 15
    PRIMARY KEY (id_ligne_ord),
    KEY idx_lo_ordonnance (id_ordonnance),
    KEY idx_lo_produit (id_produit),
    CONSTRAINT ck_lo_quantite CHECK (quantite > 0),
    CONSTRAINT fk_lo_ordonnance FOREIGN KEY (id_ordonnance)
        REFERENCES ordonnance (id_ordonnance) ON DELETE CASCADE,
    CONSTRAINT fk_lo_produit FOREIGN KEY (id_produit)
        REFERENCES produit (id_produit) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. FACTURATION ET PAIEMENTS
-- ---------------------------------------------------------------------

CREATE TABLE facture (
    id_facture    INT UNSIGNED NOT NULL AUTO_INCREMENT,
    reference     VARCHAR(40)  NOT NULL,
    date_facture  DATE         NOT NULL,
    montant_total DECIMAL(12,2) NOT NULL DEFAULT 0,
    statut        ENUM('Impayée','Partielle','Payée') NOT NULL DEFAULT 'Impayée',
    id_patient    INT UNSIGNED NOT NULL,                 -- association 16
    PRIMARY KEY (id_facture),
    UNIQUE KEY uq_facture_reference (reference),
    KEY idx_facture_patient (id_patient),
    CONSTRAINT ck_facture_montant CHECK (montant_total >= 0),
    CONSTRAINT fk_facture_patient FOREIGN KEY (id_patient)
        REFERENCES patient (id_patient) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE ligne_facture (
    id_ligne_fact INT UNSIGNED NOT NULL AUTO_INCREMENT,
    libelle       VARCHAR(150) NOT NULL,
    quantite      INT UNSIGNED NOT NULL DEFAULT 1,
    prix_unitaire DECIMAL(12,2) NOT NULL,
    id_facture    INT UNSIGNED NOT NULL,                 -- association 17
    id_produit    INT UNSIGNED NULL,                     -- association 18 (0,1) : NULL = acte médical
    PRIMARY KEY (id_ligne_fact),
    KEY idx_lf_facture (id_facture),
    KEY idx_lf_produit (id_produit),
    CONSTRAINT ck_lf_valeurs CHECK (quantite > 0 AND prix_unitaire >= 0),
    CONSTRAINT fk_lf_facture FOREIGN KEY (id_facture)
        REFERENCES facture (id_facture) ON DELETE CASCADE,
    CONSTRAINT fk_lf_produit FOREIGN KEY (id_produit)
        REFERENCES produit (id_produit) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE paiement (
    id_paiement  INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date_paiement DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    montant      DECIMAL(12,2) NOT NULL,
    mode         ENUM('Espèces','Orange Money') NOT NULL,
    reference    VARCHAR(60)  NULL,                      -- aucun code PIN ni OTP stocké
    statut       ENUM('En attente','Vérifié') NOT NULL DEFAULT 'En attente',
    id_facture   INT UNSIGNED NOT NULL,                  -- association 19
    PRIMARY KEY (id_paiement),
    KEY idx_paiement_facture (id_facture),
    CONSTRAINT ck_paiement_montant CHECK (montant > 0),
    CONSTRAINT fk_paiement_facture FOREIGN KEY (id_facture)
        REFERENCES facture (id_facture) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. SAUVEGARDES, MATÉRIEL ET JOURNAL
-- ---------------------------------------------------------------------

CREATE TABLE sauvegarde (
    id_sauvegarde     INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date_sauvegarde   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    type_sauvegarde   ENUM('Automatique','Manuelle') NOT NULL,
    emplacement       VARCHAR(255) NOT NULL,
    statut            VARCHAR(40)  NOT NULL,
    date_verification DATETIME     NULL,
    PRIMARY KEY (id_sauvegarde)
) ENGINE=InnoDB;

CREATE TABLE restauration (
    id_restauration   INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date_restauration DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    motif             VARCHAR(255) NULL,
    resultat          VARCHAR(255) NULL,
    id_sauvegarde     INT UNSIGNED NOT NULL,             -- association 20
    PRIMARY KEY (id_restauration),
    KEY idx_restauration_sauvegarde (id_sauvegarde),
    CONSTRAINT fk_restauration_sauvegarde FOREIGN KEY (id_sauvegarde)
        REFERENCES sauvegarde (id_sauvegarde) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE materiel (
    id_materiel         INT UNSIGNED NOT NULL AUTO_INCREMENT,
    designation         VARCHAR(150) NOT NULL,
    etat                ENUM('Bon état','À réparer','En panne') NOT NULL DEFAULT 'Bon état',
    date_enregistrement DATE         NOT NULL,
    PRIMARY KEY (id_materiel)
) ENGINE=InnoDB;

-- Le journal n'est ni modifié ni supprimé depuis l'application.
CREATE TABLE journal (
    id_journal     INT UNSIGNED NOT NULL AUTO_INCREMENT,
    date_heure     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    role           VARCHAR(60)  NOT NULL,
    operation      VARCHAR(255) NOT NULL,
    id_utilisateur INT UNSIGNED NOT NULL,                -- association 21
    PRIMARY KEY (id_journal),
    KEY idx_journal_utilisateur (id_utilisateur),
    KEY idx_journal_date (date_heure),
    CONSTRAINT fk_journal_utilisateur FOREIGN KEY (id_utilisateur)
        REFERENCES utilisateur (id_utilisateur) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 8. DONNÉES DE BASE : les 7 rôles du cahier des charges
-- ---------------------------------------------------------------------

INSERT INTO role (libelle, description) VALUES
 ('Directeur général',        'Supervision en lecture seule, sans accès aux données médicales'),
 ('Administrateur',           'Comptes, rôles, personnel, services, matériel, sauvegardes, journal'),
 ('Médecin',                  'Consultations, ordonnances, dossiers médicaux en lecture'),
 ('Personnel d''accueil',     'Enregistrement des patients et gestion des rendez-vous'),
 ('Responsable de pharmacie', 'Produits, lots, mouvements de stock'),
 ('Personnel financier',      'Factures, paiements et reçus'),
 ('Patient',                  'Prise et annulation de ses propres rendez-vous');
