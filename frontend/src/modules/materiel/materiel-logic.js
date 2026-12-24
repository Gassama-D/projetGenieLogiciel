// Règles de gestion du matériel médical. Aucun affichage ici : ce fichier peut être testé seul.
import { daysUntil, isValidIsoDate } from '../stocks/stock-logic.js';

// Ces valeurs viennent du cahier des charges et doivent rester identiques en base et dans l'interface.
export const ETATS = ['Bon état', 'À réparer', 'En panne'];
export const CATEGORIES = ['Diagnostic', 'Soins', 'Stérilisation', 'Conservation', 'Mobilier médical', 'Autre'];

// Une maintenance est « proche » quand elle arrive dans ce nombre de jours ou moins.
export const MAINTENANCE_SOON_DAYS = 30;

// État de la maintenance d'un équipement : en retard, proche, à jour ou non planifiée.
export function maintenanceStatus(item, today) {
  if (!item.prochaineMaintenance) return { code: 'na', label: 'Non planifiée' };
  const days = daysUntil(item.prochaineMaintenance, today);
  if (days < 0) return { code: 'retard', label: 'En retard' };
  if (days <= MAINTENANCE_SOON_DAYS) return { code: 'proche', label: 'Bientôt' };
  return { code: 'ok', label: 'À jour' };
}

// Nombre d'équipements dans chaque état.
export function countByEtat(items) {
  return ETATS.reduce((counts, etat) => ({ ...counts, [etat]: items.filter((item) => item.etat === etat).length }), {});
}

// Contrôle les données d'un nouvel équipement avant de l'enregistrer.
export function validateMateriel(input, today) {
  const fail = (error) => ({ ok: false, error });

  const nom = String(input.nom ?? '').trim();
  if (nom.length < 2) return fail('Le nom de l’équipement est obligatoire.');
  if (nom.length > 100) return fail('Le nom de l’équipement est trop long (100 caractères au plus).');
  if (!CATEGORIES.includes(input.categorie)) return fail('Choisissez une catégorie.');

  const localisation = String(input.localisation ?? '').trim();
  if (!localisation) return fail('La localisation est obligatoire.');

  if (!isValidIsoDate(input.prochaineMaintenance)) return fail('La date de prochaine maintenance est obligatoire.');
  if (daysUntil(input.prochaineMaintenance, today) < 0) return fail('La prochaine maintenance doit être une date à venir.');

  return { ok: true, value: { nom, categorie: input.categorie, localisation, prochaineMaintenance: input.prochaineMaintenance } };
}

// Change l'état d'un équipement et retourne une nouvelle liste (l'originale n'est pas modifiée).
export function changeEtat(items, id, etat) {
  if (!ETATS.includes(etat)) return { ok: false, error: 'État inconnu.' };

  const item = items.find((entry) => entry.id === Number(id));
  if (!item) return { ok: false, error: 'Équipement introuvable.' };
  if (item.etat === etat) return { ok: false, error: `Cet équipement est déjà « ${etat} ».` };

  return { ok: true, item: { ...item, etat }, items: items.map((entry) => (entry.id === item.id ? { ...entry, etat } : entry)) };
}
