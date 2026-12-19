CREATE DATABASE IF NOT EXISTS clinique CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE clinique;

-- Ce schéma ne contient aucune donnée réelle de patient.
CREATE TABLE roles (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(60) NOT NULL UNIQUE,
  description VARCHAR(255) NULL
);

CREATE TABLE utilisateurs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom_complet VARCHAR(150) NOT NULL,
  login VARCHAR(100) NOT NULL UNIQUE,
  mot_de_passe_hash VARCHAR(255) NOT NULL,
  role_id INT NOT NULL,
  actif BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id)
);

CREATE TABLE patients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  identifiant VARCHAR(40) NOT NULL UNIQUE,
  nom VARCHAR(80) NOT NULL,
  prenom VARCHAR(80) NOT NULL,
  date_naissance DATE NULL,
  sexe ENUM('F','M','Autre') NULL,
  telephone VARCHAR(30) NULL,
  adresse VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE personnel (
  id INT AUTO_INCREMENT PRIMARY KEY,
  utilisateur_id INT NULL,
  nom_complet VARCHAR(150) NOT NULL,
  fonction VARCHAR(80) NOT NULL,
  service VARCHAR(100) NULL,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
);

CREATE TABLE rendez_vous (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  medecin_id INT NOT NULL,
  date_rendez_vous DATE NOT NULL,
  heure TIME NOT NULL,
  statut ENUM('Demandé','Confirmé','Annulation demandée','Annulé','Réalisé') NOT NULL DEFAULT 'Demandé',
  motif_annulation VARCHAR(255) NULL,
  annule_par INT NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(id),
  FOREIGN KEY (medecin_id) REFERENCES personnel(id),
  FOREIGN KEY (annule_par) REFERENCES utilisateurs(id) ON DELETE SET NULL
);

CREATE TABLE consultations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  rendez_vous_id INT NOT NULL UNIQUE,
  patient_id INT NOT NULL,
  medecin_id INT NOT NULL,
  observations TEXT NULL,
  diagnostic TEXT NULL,
  date_consultation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (rendez_vous_id) REFERENCES rendez_vous(id),
  FOREIGN KEY (patient_id) REFERENCES patients(id),
  FOREIGN KEY (medecin_id) REFERENCES personnel(id)
);

CREATE TABLE ordonnances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  consultation_id INT NOT NULL,
  date_ordonnance DATE NOT NULL,
  FOREIGN KEY (consultation_id) REFERENCES consultations(id)
);

CREATE TABLE produits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reference VARCHAR(60) NOT NULL UNIQUE,
  nom VARCHAR(150) NOT NULL,
  seuil_alerte INT NOT NULL DEFAULT 0
);

CREATE TABLE lots (
  id INT AUTO_INCREMENT PRIMARY KEY,
  produit_id INT NOT NULL,
  numero_lot VARCHAR(80) NOT NULL,
  quantite INT NOT NULL DEFAULT 0,
  date_peremption DATE NOT NULL,
  FOREIGN KEY (produit_id) REFERENCES produits(id)
);

CREATE TABLE mouvements_stock (
  id INT AUTO_INCREMENT PRIMARY KEY,
  lot_id INT NOT NULL,
  type_mouvement ENUM('Entrée','Sortie') NOT NULL,
  quantite INT NOT NULL,
  motif VARCHAR(255) NOT NULL,
  utilisateur_id INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (lot_id) REFERENCES lots(id),
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
);

CREATE TABLE factures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  reference VARCHAR(60) NOT NULL UNIQUE,
  statut ENUM('Impayée','Partielle','Payée') NOT NULL DEFAULT 'Impayée',
  montant_total DECIMAL(12,2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id)
);

CREATE TABLE paiements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  facture_id INT NOT NULL,
  montant DECIMAL(12,2) NOT NULL,
  mode ENUM('Espèces','Orange Money') NOT NULL,
  reference_transaction VARCHAR(120) NULL,
  statut ENUM('En attente','Vérifié','Refusé') NOT NULL DEFAULT 'En attente',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (facture_id) REFERENCES factures(id)
);

CREATE TABLE journal_operations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  utilisateur_id INT NULL,
  operation VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
);

CREATE TABLE sauvegardes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fichier VARCHAR(255) NOT NULL,
  statut ENUM('Créée','Vérifiée','Échouée','Restaurée') NOT NULL DEFAULT 'Créée',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  utilisateur_id INT NULL,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
);
