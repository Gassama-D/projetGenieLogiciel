import { db } from '../config/database.js';

// Le journal est consultable mais ne doit jamais exposer de données médicales.
export async function listerJournal({ limite = 100 } = {}) {
  const taille = Math.min(200, Math.max(1, Number(limite) || 100));
  const [lignes] = await db.query(
    `SELECT j.id, j.created_at, j.operation, j.role,
            u.nom_complet, u.login
       FROM journal_operations j
       LEFT JOIN utilisateurs u ON u.id = j.utilisateur_id
      ORDER BY j.id DESC
      LIMIT ?`,
    [taille],
  );
  return { operations: lignes };
}
