// Données temporaires du matériel, en attendant l'API.
// À noter : le schéma SQL actuel ne contient pas encore de table pour le matériel.
import { todayIso } from '../stocks/stock-logic.js';
import { changeEtat, validateMateriel } from './materiel-logic.js';

let items = [];
let events = [];
let nextId = 1;

// Retourne la date du jour décalée de quelques jours, au format AAAA-MM-JJ.
function inDays(days, today) {
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Remet les données de démonstration à zéro (utilisé au démarrage et par les tests).
export function resetMateriel(today = todayIso()) {
  items = [
    { id: 1, nom: 'Échographe portable', categorie: 'Diagnostic', localisation: 'Salle d’examen 1', etat: 'Fonctionnel', prochaineMaintenance: inDays(45, today) },
    { id: 2, nom: 'Autoclave', categorie: 'Stérilisation', localisation: 'Stérilisation', etat: 'En maintenance', prochaineMaintenance: inDays(10, today) },
    { id: 3, nom: 'Électrocardiographe', categorie: 'Diagnostic', localisation: 'Cardiologie', etat: 'Fonctionnel', prochaineMaintenance: inDays(-10, today) },
    { id: 4, nom: 'Réfrigérateur à vaccins', categorie: 'Conservation', localisation: 'Pharmacie', etat: 'Fonctionnel', prochaineMaintenance: inDays(20, today) },
    { id: 5, nom: 'Lit d’hospitalisation n° 4', categorie: 'Mobilier médical', localisation: 'Hospitalisation', etat: 'Hors service', prochaineMaintenance: inDays(60, today) },
    { id: 6, nom: 'Tensiomètre n° 2', categorie: 'Diagnostic', localisation: 'Consultation 2', etat: 'Fonctionnel', prochaineMaintenance: inDays(120, today) },
    { id: 7, nom: 'Nébuliseur', categorie: 'Soins', localisation: 'Pédiatrie', etat: 'Fonctionnel', prochaineMaintenance: inDays(60, today) },
  ];
  events = [];
  nextId = items.length + 1;
}

resetMateriel();

export function getMateriel() {
  return items.map((item) => ({ ...item }));
}

export function getMaterielEvents() {
  return events.map((event) => ({ ...event }));
}

// Enregistre un événement dans l'historique du matériel (le plus récent en premier).
function logEvent(action, item, utilisateur, now) {
  events.unshift({ date: now.toISOString().slice(0, 16).replace('T', ' '), utilisateur, action, equipement: item.nom });
}

// Ajoute un nouvel équipement (il commence « Fonctionnel »).
export function addMateriel(input, utilisateur, today = todayIso(), now = new Date()) {
  const check = validateMateriel(input, today);
  if (!check.ok) return check;

  const item = { id: nextId++, etat: 'Fonctionnel', ...check.value };
  items = [...items, item];
  logEvent('Équipement ajouté', item, utilisateur, now);
  return { ok: true, item, message: `Équipement ajouté : ${item.nom}.` };
}

// Met un équipement en maintenance, hors service ou le remet en service.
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
