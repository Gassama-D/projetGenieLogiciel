import { db } from '../config/database.js';

// Médecins = membres du personnel dont la fonction est « Médecin », avec leurs services.
export async function listerMedecins() {
  const [medecins] = await db.query(
    `SELECT p.id, p.matricule, p.nom_complet, p.specialite,
            GROUP_CONCAT(s.nom ORDER BY s.nom SEPARATOR ', ') AS services
     FROM personnel p
     LEFT JOIN personnel_services ps ON ps.personnel_id = p.id
     LEFT JOIN services s ON s.id = ps.service_id
     WHERE p.fonction IN ('Médecin', 'Medecin')
     GROUP BY p.id, p.matricule, p.nom_complet, p.specialite
     ORDER BY p.nom_complet`,
  );
  return medecins;
}
