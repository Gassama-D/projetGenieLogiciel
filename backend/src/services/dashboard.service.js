import { db } from '../config/database.js';
import { erreurHttp } from './facturation.service.js';

const lignes = async (sql, params = []) => (await db.query(sql, params))[0];
const nombre = async (sql, params = []) => Number((await lignes(sql, params))[0].n);

const patients = () => nombre('SELECT COUNT(*) AS n FROM patients');
const rendezVous = () => lignes('SELECT statut, COUNT(*) AS total FROM rendez_vous GROUP BY statut');
const consultations = () => nombre('SELECT COUNT(*) AS n FROM consultations');
const stocksFaibles = () => nombre(
  `SELECT COUNT(*) AS n FROM (
     SELECT p.id FROM produits p
     LEFT JOIN lots l ON l.produit_id = p.id AND l.date_peremption >= CURDATE()
     GROUP BY p.id, p.seuil_alerte
     HAVING COALESCE(SUM(l.quantite), 0) <= p.seuil_alerte) s`);

async function finances() {
  return {
    factures: await lignes('SELECT statut, COUNT(*) AS total, SUM(montant_total) AS montant FROM factures GROUP BY statut'),
    paiements: await lignes('SELECT statut, COUNT(*) AS total, SUM(montant) AS montant FROM paiements GROUP BY statut'),
    encaissements_par_mois: await lignes(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS mois, SUM(montant) AS montant FROM paiements
       WHERE statut = 'Vérifié' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
       GROUP BY mois ORDER BY mois`),
  };
}

// Le contenu dépend du rôle (cahier des charges 7.10 et 8).
export async function statistiques(role, utilisateurId) {
  switch (role) {
    case 'Directeur général':
      return {
        patients: await patients(), rendez_vous: await rendezVous(), consultations: await consultations(),
        stocks_faibles: await stocksFaibles(), ...await finances(),
      };
    case 'Finance':
    case 'Personnel financier':
      return finances();
    case 'Responsable de pharmacie':
    case 'Pharmacie':
      return { stocks_faibles: await stocksFaibles() };
    case 'Médecin': {
      const [medecin] = await lignes('SELECT id FROM personnel WHERE utilisateur_id = ?', [utilisateurId]);
      if (!medecin) throw erreurHttp(403, 'Compte médecin non identifié.');
      return {
        patients: await patients(),
        rendez_vous: await lignes('SELECT statut, COUNT(*) AS total FROM rendez_vous WHERE medecin_id = ? GROUP BY statut', [medecin.id]),
        consultations: await nombre('SELECT COUNT(*) AS n FROM consultations WHERE medecin_id = ?', [medecin.id]),
      };
    }
    case 'Administrateur':
      return {
        comptes_actifs: await nombre('SELECT COUNT(*) AS n FROM utilisateurs WHERE actif = TRUE'),
        personnel: await nombre('SELECT COUNT(*) AS n FROM personnel'),
        materiel: await lignes('SELECT etat, COUNT(*) AS total FROM materiels GROUP BY etat'),
        sauvegardes: await nombre('SELECT COUNT(*) AS n FROM sauvegardes'),
      };
    default:
      throw erreurHttp(403, 'Permission insuffisante.');
  }
}
