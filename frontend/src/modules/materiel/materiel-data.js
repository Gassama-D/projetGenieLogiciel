// Données temporaires du matériel, en attendant la route API dédiée.
// La table `materiels` existe déjà dans le schéma SQL version 2.
import { todayIso } from '../stocks/stock-logic.js';
import { changeEtat, validateMateriel } from './materiel-logic.js';
import { apiRequest } from '../../services/api.js';
import { apiMode, describeApiError } from '../stocks/mode-api.js';

let items = [];
let events = [];
let nextId = 1;
let materielSource = 'local';
let materielError = '';
let lastSyncAttempt = 0;

// Retourne la date du jour décalée de quelques jours, au format AAAA-MM-JJ.
function inDays(days, today) {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Remet les données de démonstration à zéro (utilisé au démarrage et par les tests).
export function resetMateriel(today = todayIso()) {
  items = [
    { id: 1, nom: 'Échographe portable', categorie: 'Diagnostic', localisation: 'Salle d’examen 1', etat: 'Bon état', prochaineMaintenance: inDays(45, today) },
    { id: 2, nom: 'Autoclave', categorie: 'Stérilisation', localisation: 'Stérilisation', etat: 'À réparer', prochaineMaintenance: inDays(10, today) },
    { id: 3, nom: 'Électrocardiographe', categorie: 'Diagnostic', localisation: 'Cardiologie', etat: 'Bon état', prochaineMaintenance: inDays(-10, today) },
    { id: 4, nom: 'Réfrigérateur à vaccins', categorie: 'Conservation', localisation: 'Pharmacie', etat: 'Bon état', prochaineMaintenance: inDays(20, today) },
    { id: 5, nom: 'Lit d’hospitalisation n° 4', categorie: 'Mobilier médical', localisation: 'Hospitalisation', etat: 'En panne', prochaineMaintenance: inDays(60, today) },
    { id: 6, nom: 'Tensiomètre n° 2', categorie: 'Diagnostic', localisation: 'Consultation 2', etat: 'Bon état', prochaineMaintenance: inDays(120, today) },
    { id: 7, nom: 'Nébuliseur', categorie: 'Soins', localisation: 'Pédiatrie', etat: 'Bon état', prochaineMaintenance: inDays(60, today) },
  ];
  events = [];
  nextId = items.length + 1;
}

resetMateriel();

// En mode API, on ne montre jamais le matériel de démonstration : tout vient du serveur.
if (apiMode()) {
  items = [];
  events = [];
}

// Message d'erreur du serveur à afficher en haut de la page (vide si tout va bien).
export function getMaterielError() {
  return materielError;
}

export function getMateriel() {
  return items.map((item) => ({ ...item }));
}

export function getMaterielEvents() {
  return events.map((event) => ({ ...event }));
}

// Adapte les noms SQL aux noms lisibles déjà utilisés par les composants frontend.
function mapMateriel(row) {
  return {
    id: Number(row.id),
    nom: row.designation ?? row.nom,
    categorie: row.categorie || '',
    localisation: row.localisation || '',
    etat: row.etat,
    prochaineMaintenance: String(row.prochaine_maintenance ?? row.prochaineMaintenance ?? '').slice(0, 10),
  };
}

function mapEvent(row) {
  return {
    date: String(row.created_at ?? row.date ?? '').replace('T', ' ').slice(0, 16),
    utilisateur: row.utilisateur || 'Système',
    action: row.action || '',
    equipement: row.designation || row.equipement || '',
  };
}

// Charge le matériel et son historique depuis l'API (mode API : erreur affichée, jamais de données de démonstration).
export async function syncMaterielFromApi({ force = false } = {}) {
  const now = Date.now();
  if (!force && now - lastSyncAttempt < 1500) return materielSource === 'api';
  lastSyncAttempt = now;
  try {
    const [rows, operationRows] = await Promise.all([
      apiRequest('/materiel'),
      apiRequest('/materiel/operations'),
    ]);
    items = rows.map(mapMateriel);
    events = operationRows.map(mapEvent);
    nextId = items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    materielSource = 'api';
    materielError = '';
    return true;
  } catch (error) {
    if (!apiMode()) return false;
    items = [];
    events = [];
    materielSource = 'error';
    materielError = describeApiError(error);
    return true;
  }
}

export function materielUsesApi() {
  return materielSource === 'api';
}

// Crée l'équipement dans la base quand l'API est disponible, sinon utilise le secours local.
export async function addMaterielWithApi(input, utilisateur) {
  if (apiMode() && !materielUsesApi()) return { ok: false, error: materielError || 'Le serveur n’est pas joignable : équipement non enregistré.' };
  if (!materielUsesApi()) return addMateriel(input, utilisateur);
  try {
    const response = await apiRequest('/materiel', {
      method: 'POST',
      body: JSON.stringify({ designation: input.nom, categorie: input.categorie, localisation: input.localisation, prochaine_maintenance: input.prochaineMaintenance }),
    });
    await syncMaterielFromApi({ force: true });
    return { ok: true, message: response.message || 'Équipement enregistré.' };
  } catch (error) {
    return { ok: false, error: error instanceof TypeError ? describeApiError(error) : error.message };
  }
}

// Change l'état officiel et recharge la liste pour refléter immédiatement la base.
export async function setEtatWithApi(id, etat, utilisateur) {
  if (apiMode() && !materielUsesApi()) return { ok: false, error: materielError || 'Le serveur n’est pas joignable : état non modifié.' };
  if (!materielUsesApi()) return setEtat(id, etat, utilisateur);
  try {
    const response = await apiRequest(`/materiel/${encodeURIComponent(id)}/etat`, {
      method: 'PATCH',
      body: JSON.stringify({ etat }),
    });
    await syncMaterielFromApi({ force: true });
    return { ok: true, message: response.message || 'État du matériel mis à jour.' };
  } catch (error) {
    return { ok: false, error: error instanceof TypeError ? describeApiError(error) : error.message };
  }
}

// Enregistre un événement dans l'historique du matériel (le plus récent en premier).
function logEvent(action, item, utilisateur, now) {
  events.unshift({ date: now.toISOString().slice(0, 16).replace('T', ' '), utilisateur, action, equipement: item.nom });
}

// Ajoute un nouvel équipement (il commence « Bon état »).
export function addMateriel(input, utilisateur, today = todayIso(), now = new Date()) {
  const check = validateMateriel(input, today);
  if (!check.ok) return check;

  const item = { id: nextId++, etat: 'Bon état', ...check.value };
  items = [...items, item];
  logEvent('Équipement ajouté', item, utilisateur, now);
  return { ok: true, item, message: `Équipement ajouté : ${item.nom}.` };
}

// Change l'état officiel d'un équipement ou le remet en bon état.
export function setEtat(id, etat, utilisateur, now = new Date()) {
  const result = changeEtat(items, id, etat);
  if (!result.ok) return result;

  items = result.items;
  logEvent(`État changé : ${etat}`, result.item, utilisateur, now);
  return { ok: true, item: result.item, message: `${result.item.nom} : ${etat}.` };
}

// Entrées prêtes pour le journal des opérations (module journal de la coordination).
export function getMaterielJournal() {
  return events.map((event) => ({ time: event.date, actor: event.utilisateur, action: event.action, target: event.equipement, type: 'Matériel' }));
}
