import { db } from '../config/database.js';

function erreur(status, message) {
  return Object.assign(new Error(message), { status });
}

function texte(value, label, maximum, required = false) {
  const result = String(value ?? '').trim();
  if (required && !result) throw erreur(422, `${label} est obligatoire.`);
  if (result.length > maximum) throw erreur(422, `${label} dépasse ${maximum} caractères.`);
  return result || null;
}

function serviceIds(value) {
  const items = Array.isArray(value) ? value : value ? [value] : [];
  const ids = [...new Set(items.map(Number))];
  if (ids.some((id) => !Number.isInteger(id) || id < 1)) throw erreur(422, 'Service invalide.');
  return ids;
}

async function lierServices(connection, personnelId, ids) {
  if (!ids.length) return;
  const [rows] = await connection.query('SELECT id FROM services WHERE id IN (?)', [ids]);
  if (rows.length !== ids.length) throw erreur(422, 'Un des services sélectionnés est introuvable.');
  await connection.query('INSERT INTO personnel_services (personnel_id, service_id) VALUES ?', [ids.map((id) => [personnelId, id])]);
}

async function journaliser(connection, userId, action) {
  await connection.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [userId, action]);
}

export async function listerPersonnel() {
  const [personnel] = await db.query(
    `SELECT id, matricule, nom_complet, specialite, telephone, adresse, email,
            DATE_FORMAT(date_embauche, '%Y-%m-%d') AS date_embauche
       FROM personnel
      WHERE fonction IN ('Médecin', 'Medecin')
      ORDER BY nom_complet`,
  );
  const [affectations] = await db.query(
    `SELECT ps.personnel_id, s.id AS service_id, s.nom AS service_nom
       FROM personnel_services ps JOIN services s ON s.id = ps.service_id
      ORDER BY s.nom`,
  );
  const parPersonnel = new Map();
  for (const row of affectations) {
    const entries = parPersonnel.get(row.personnel_id) || [];
    entries.push({ id: row.service_id, nom: row.service_nom });
    parPersonnel.set(row.personnel_id, entries);
  }
  return {
    personnel: personnel.map((row) => ({ ...row, services: parPersonnel.get(row.id) || [] })),
    services: await listerServices(),
  };
}

export async function listerServices() {
  const [rows] = await db.query('SELECT id, nom, description FROM services ORDER BY nom');
  return rows.map((row) => ({ id: row.id, nom: row.nom, description: row.description }));
}

function donneesPersonnel(body = {}) {
  const first = String(body.prenom || '').trim();
  const last = String(body.nom || '').trim();
  const nomComplet = texte(body.nom_complet || `${first} ${last}`.trim(), 'Nom complet', 150, true);
  const telephone = texte(body.telephone ?? body.tel, 'Téléphone', 30);
  const adresse = texte(body.adresse ?? body.adr, 'Adresse', 255);
  const email = texte(body.email, 'Email', 120);
  if (email && !/^[a-z0-9]+(?:[._-][a-z0-9]+)*@gmail\.com$/i.test(email)) throw erreur(422, 'L’adresse email doit respecter le format nom@gmail.com.');
  const specialite = texte(body.specialite ?? body.spe, 'Spécialité', 80);
  const dateEmbauche = body.date_embauche ?? body.emb ?? null;
  if (dateEmbauche && !/^\d{4}-\d{2}-\d{2}$/.test(String(dateEmbauche))) throw erreur(422, 'Date d’embauche invalide.');
  return { nomComplet, telephone, adresse, email, specialite, dateEmbauche, services: serviceIds(body.service_ids ?? body.sv) };
}

export async function creerPersonnel(body, userId) {
  const data = donneesPersonnel(body);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.query(
      `INSERT INTO personnel (nom_complet, fonction, specialite, telephone, adresse, email, date_embauche)
       VALUES (?, 'Médecin', ?, ?, ?, ?, ?)`,
      [data.nomComplet, data.specialite, data.telephone, data.adresse, data.email, data.dateEmbauche],
    );
    const id = result.insertId;
    await connection.query('UPDATE personnel SET matricule = ? WHERE id = ?', [`MED-${String(id).padStart(3, '0')}`, id]);
    await lierServices(connection, id, data.services);
    await journaliser(connection, userId, `Création de la fiche médecin MED-${String(id).padStart(3, '0')}`);
    await connection.commit();
    return { id, matricule: `MED-${String(id).padStart(3, '0')}`, nom_complet: data.nomComplet, specialite: data.specialite, telephone: data.telephone, adresse: data.adresse, email: data.email, date_embauche: data.dateEmbauche, services: data.services };
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') throw erreur(409, 'Cette fiche ou ce matricule existe déjà.');
    throw error;
  } finally {
    connection.release();
  }
}

export async function modifierPersonnel(id, body, userId) {
  const personnelId = Number(id);
  if (!Number.isInteger(personnelId) || personnelId < 1) throw erreur(400, 'Identifiant invalide.');
  const data = donneesPersonnel(body);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [existing] = await connection.query("SELECT id, matricule FROM personnel WHERE id = ? AND fonction IN ('Médecin', 'Medecin') FOR UPDATE", [personnelId]);
    if (!existing.length) throw erreur(404, 'Fiche médecin introuvable.');
    await connection.query(
      'UPDATE personnel SET nom_complet = ?, specialite = ?, telephone = ?, adresse = ?, email = ?, date_embauche = ? WHERE id = ?',
      [data.nomComplet, data.specialite, data.telephone, data.adresse, data.email, data.dateEmbauche, personnelId],
    );
    await connection.query('DELETE FROM personnel_services WHERE personnel_id = ?', [personnelId]);
    await lierServices(connection, personnelId, data.services);
    await journaliser(connection, userId, `Modification de la fiche médecin ${existing[0].matricule || personnelId}`);
    await connection.commit();
    return { id: personnelId, matricule: existing[0].matricule, nom_complet: data.nomComplet, specialite: data.specialite, telephone: data.telephone, adresse: data.adresse, email: data.email, date_embauche: data.dateEmbauche, services: data.services };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function creerService(body, userId) {
  const nom = texte(body.nom, 'Nom du service', 100, true);
  const description = texte(body.description ?? body.desc, 'Description', 255);
  try {
    const [result] = await db.query('INSERT INTO services (nom, description) VALUES (?, ?)', [nom, description]);
    await db.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [userId, `Création du service ${nom}`]);
    return { id: result.insertId, nom, description };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw erreur(409, 'Ce service existe déjà.');
    throw error;
  }
}

export async function modifierService(id, body, userId) {
  const serviceId = Number(id);
  if (!Number.isInteger(serviceId) || serviceId < 1) throw erreur(400, 'Identifiant invalide.');
  const nom = texte(body.nom, 'Nom du service', 100, true);
  const description = texte(body.description ?? body.desc, 'Description', 255);
  try {
    const [existing] = await db.query('SELECT id FROM services WHERE id = ?', [serviceId]);
    if (!existing.length) throw erreur(404, 'Service introuvable.');
    await db.query('UPDATE services SET nom = ?, description = ? WHERE id = ?', [nom, description, serviceId]);
    await db.query('INSERT INTO journal_operations (utilisateur_id, operation) VALUES (?, ?)', [userId, `Modification du service ${nom}`]);
    return { id: serviceId, nom, description };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw erreur(409, 'Ce service existe déjà.');
    throw error;
  }
}
