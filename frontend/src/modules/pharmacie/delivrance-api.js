// Délivrance liée à l'ordonnance (mode API) : on choisit une ordonnance non délivrée, le patient est celui
// de la consultation, et le serveur retire TOUTES les lignes du stock (tout ou rien, plus ancien lot d'abord).
import { apiRequest } from '../../services/api.js';
import { describeApiError } from '../stocks/mode-api.js';
import { syncInventoryFromApi } from '../stocks/stock-data.js';

const MAX_ORDONNANCES = 30;

// Ordonnances en attente de délivrance, avec leurs lignes et le patient concerné.
export async function chargerOrdonnancesADelivrer() {
  try {
    const liste = await apiRequest(`/ordonnances?limite=${MAX_ORDONNANCES}`);
    const enAttente = (liste.ordonnances || []).filter((ordonnance) => !Number(ordonnance.delivree));
    const detaillees = await Promise.all(enAttente.map((ordonnance) => apiRequest(`/ordonnances/${ordonnance.id}`)));
    return { ok: true, ordonnances: detaillees.map((ordonnance) => ({
      id: Number(ordonnance.id),
      date: String(ordonnance.date_ordonnance || ''),
      patient: `${ordonnance.patient_prenom || ''} ${ordonnance.patient_nom || ''}`.trim() || 'Patient inconnu',
      medecin: ordonnance.medecin_nom || '',
      lignes: (ordonnance.lignes || []).map((ligne) => ({ produitId: Number(ligne.produit_id), designation: ligne.designation, quantite: Number(ligne.quantite) })),
    })) };
  } catch (error) {
    return { ok: false, error: describeApiError(error) };
  }
}

// Demande au serveur de délivrer l'ordonnance, puis recharge le stock.
export async function delivrerOrdonnanceApi(id) {
  try {
    const reponse = await apiRequest(`/ordonnances/${encodeURIComponent(id)}/delivrer`, { method: 'POST', body: JSON.stringify({}) });
    await syncInventoryFromApi({ force: true });
    return { ok: true, message: reponse.message || 'Ordonnance délivrée.' };
  } catch (error) {
    return { ok: false, error: error instanceof TypeError ? describeApiError(error) : error.message };
  }
}
