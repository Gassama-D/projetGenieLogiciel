-- Migration non destructive pour les bases déjà créées avant la PR matériel.
USE clinique;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'materiels' AND column_name = 'categorie') = 0,
  'ALTER TABLE materiels ADD COLUMN categorie VARCHAR(80) NULL', 'SELECT 1');
PREPARE migration_step FROM @sql; EXECUTE migration_step; DEALLOCATE PREPARE migration_step;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'materiels' AND column_name = 'localisation') = 0,
  'ALTER TABLE materiels ADD COLUMN localisation VARCHAR(120) NULL', 'SELECT 1');
PREPARE migration_step FROM @sql; EXECUTE migration_step; DEALLOCATE PREPARE migration_step;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'materiels' AND column_name = 'prochaine_maintenance') = 0,
  'ALTER TABLE materiels ADD COLUMN prochaine_maintenance DATE NULL', 'SELECT 1');
PREPARE migration_step FROM @sql; EXECUTE migration_step; DEALLOCATE PREPARE migration_step;

ALTER TABLE materiels
  MODIFY etat ENUM('Bon état','À réparer','En panne') NOT NULL DEFAULT 'Bon état';

CREATE TABLE IF NOT EXISTS materiel_operations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  materiel_id INT NOT NULL,
  action VARCHAR(255) NOT NULL,
  utilisateur_id INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (materiel_id) REFERENCES materiels(id) ON DELETE CASCADE,
  FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE SET NULL
) ENGINE=InnoDB;
