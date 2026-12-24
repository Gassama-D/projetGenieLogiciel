import { renderNavigation } from '../../utils/navigation.js';
import { filterFinanceRecords, invoicesToCsv } from './finance-utils.js';
import { hasPermission } from '../../utils/permissions.js';
import { apiRequest } from '../../services/api.js';

// État d'affichage local : il est remplacé dès que l'API renvoie les données.
// Aucune création ou modification ne doit être considérée comme enregistrée
// tant qu'elle n'a pas été acceptée par le backend.
let invoices = [
  { reference: 'FAC-2026-042', patient: 'Amadou Bah', date: '18 juin 2026', amount: '125 000 GNF', status: 'Payée' },
  { reference: 'FAC-2026-041', patient: 'Fatoumata Diallo', date: '18 juin 2026', amount: '85 000 GNF', status: 'En attente' },
  { reference: 'FAC-2026-040', patient: 'Mamadou Sylla', date: '17 juin 2026', amount: '150 000 GNF', status: 'Payée' },
];

let payments = [
  { reference: 'PAY-1024', patient: 'Amadou Bah', method: 'Espèces', date: '18 juin 2026', amount: '125 000 GNF' },
  { reference: 'PAY-1023', patient: 'Mamadou Sylla', method: 'Mobile Money', date: '17 juin 2026', amount: '150 000 GNF' },
  { reference: 'PAY-1022', patient: 'Aïssatou Camara', method: 'Carte bancaire', date: '17 juin 2026', amount: '95 000 GNF' },
];

function formatAmount(value) {
  return `${Number(value || 0).toLocaleString('fr-FR')} GNF`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(date);
}

function mapInvoice(item) {
  return {
    id: item.id,
    reference: item.reference,
    patient: `${item.patient_prenom || ''} ${item.patient_nom || ''}`.trim() || item.patient_identifiant || 'Patient',
    date: formatDate(item.created_at),
    amount: formatAmount(item.montant_total),
    status: item.statut || 'Impayée',
  };
}

function mapPayment(item) {
  return {
    id: item.id,
    reference: `PAY-${String(item.id).padStart(4, '0')}`,
    patient: item.facture_reference || `Facture #${item.facture_id}`,
    method: item.mode,
    date: formatDate(item.created_at),
    amount: formatAmount(item.montant),
    status: item.statut,
  };
}

const financeIndicators = [
  ['Chiffre d’affaires du mois', '2 450 000 GNF', '+ 8,4 % ce mois'],
  ['Factures en attente', '6', 'À traiter cette semaine'],
  ['Paiements enregistrés', '42', '+ 12 depuis lundi'],
  ['Taux de recouvrement', '87 %', 'Objectif : 90 %'],
];

// Échappe les valeurs avant leur insertion dans le HTML.
function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

// Construit l'en-tête et le menu communs aux pages du pôle finance.
function renderShell(user, page, title, content) {
  const name = escapeHtml(user.name);
  const role = escapeHtml(user.role);
  return `<div class="app-shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">+</span> Clinique</div><nav class="main-nav" aria-label="Navigation principale">${renderNavigation(page, user.role)}</nav><button class="nav-link logout-link" data-action="logout">Déconnexion</button></aside><main class="content"><header class="topbar"><div><p class="eyebrow">Espace ${role}</p><h1>${title}</h1></div><div class="user-chip"><span class="avatar">${name.charAt(0).toUpperCase()}</span><span>${name}</span></div></header>${content}</main></div>`;
}

// Construit les lignes visibles du tableau des factures.
function renderInvoiceRows(records, role = 'Personnel financier') {
  return records.map((invoice) => {
    const actions = `<button class="table-action action-view" type="button">Voir</button>${hasPermission(role, 'finance.invoice.update') ? '<button class="table-action action-edit" type="button">Modifier</button>' : ''}${hasPermission(role, 'finance.invoice.delete') ? '<button class="table-action action-delete" type="button">Supprimer</button>' : ''}`;
    return `<tr><td><strong>${escapeHtml(invoice.reference)}</strong></td><td>${escapeHtml(invoice.patient)}</td><td>${escapeHtml(invoice.date)}</td><td><strong>${escapeHtml(invoice.amount)}</strong></td><td><span class="status ${invoice.status === 'Payée' ? 'status-green' : 'status-blue'}">${escapeHtml(invoice.status)}</span></td><td class="table-actions">${actions}</td></tr>`;
  }).join('');
}

// Construit les lignes visibles du tableau des paiements.
function renderPaymentRows(records, role = 'Personnel financier') {
  const action = hasPermission(role, 'finance.payment.cancel') ? '<td><button class="table-action table-action-danger" type="button">Annuler</button></td>' : '';
  return records.map((payment) => `<tr><td><strong>${escapeHtml(payment.reference)}</strong></td><td>${escapeHtml(payment.patient)}</td><td>${escapeHtml(payment.method)}</td><td>${escapeHtml(payment.date)}</td><td><strong>${escapeHtml(payment.amount)}</strong></td>${action}</tr>`).join('');
}

function renderFinanceDialog(type) {
  const isInvoice = type === 'invoice';
  const fields = isInvoice
    ? '<label for="invoice-patient">Identifiant du patient</label><input id="invoice-patient" name="patient_id" required inputmode="numeric" placeholder="Ex. 12" /><label for="invoice-label">Libellé de la prestation</label><input id="invoice-label" name="label" required maxlength="150" placeholder="Ex. Consultation générale" /><label for="invoice-amount">Prix unitaire (GNF)</label><input id="invoice-amount" name="amount" required inputmode="numeric" placeholder="Ex. 125000" />'
    : '<label for="payment-reference">Identifiant de la facture</label><input id="payment-reference" name="facture_id" required inputmode="numeric" placeholder="Ex. 43" /><label for="payment-amount">Montant (GNF)</label><input id="payment-amount" name="amount" required inputmode="numeric" placeholder="Ex. 125000" /><label for="payment-method">Moyen de paiement</label><select id="payment-method" name="method" required><option value="">Choisir un moyen</option><option>Espèces</option><option>Orange Money</option></select><label for="payment-transaction">Référence Orange Money</label><input id="payment-transaction" name="reference_transaction" maxlength="120" placeholder="Obligatoire pour Orange Money" />';
  return `<div class="finance-modal" data-finance-modal="${type}" hidden><div class="finance-modal-card" role="dialog" aria-modal="true" aria-labelledby="${type}-form-title"><div class="panel-heading"><h2 id="${type}-form-title">${isInvoice ? 'Nouvelle facture' : 'Nouveau paiement'}</h2><button class="modal-close" data-close-finance-form type="button" aria-label="Fermer">×</button></div><form data-finance-form="${type}" novalidate>${fields}<p class="form-error" data-finance-error></p><button class="button button-primary" type="submit">Enregistrer</button></form></div></div>`;
}

// Affiche la page de facturation avec recherche et export des données chargées.
function renderInvoicesPage(user) {
  const createButton = hasPermission(user.role, 'finance.invoice.create') ? '<button class="button button-primary button-fit" data-open-finance-form="invoice" type="button">+ Nouvelle facture</button>' : '';
  const exportButton = hasPermission(user.role, 'finance.export') ? '<button class="button button-secondary button-fit" data-export-invoices type="button">Exporter CSV</button>' : '';
  return renderShell(user, 'facturation', 'Facturation', `<section class="finance-summary" aria-label="Résumé financier"><article class="finance-card"><span>Total du mois</span><strong>2 450 000 GNF</strong><small>+ 8,4 % par rapport au mois dernier</small></article><article class="finance-card"><span>Factures en attente</span><strong>6</strong><small>À vérifier cette semaine</small></article><article class="finance-card"><span>Taux de recouvrement</span><strong>87 %</strong><small>Objectif mensuel : 90 %</small></article></section><section class="panel table-panel" aria-labelledby="invoices-title"><div class="panel-heading"><h2 id="invoices-title">Factures récentes <span class="count-badge" data-count="invoices">${invoices.length}</span></h2><div class="table-tools"><input class="table-search" data-search="invoices" type="search" placeholder="Rechercher une facture" aria-label="Rechercher une facture" />${createButton}${exportButton}</div></div><div class="table-scroll"><table class="data-table"><thead><tr><th>Référence</th><th>Patient</th><th>Date</th><th>Montant</th><th>Statut</th><th>Action</th></tr></thead><tbody data-table-body="invoices">${renderInvoiceRows(invoices, user.role)}</tbody></table></div></section>${renderFinanceDialog('invoice')}`);
}

// Affiche l'historique des paiements avec recherche.
function renderPaymentsPage(user) {
  const createButton = hasPermission(user.role, 'finance.payment.create') ? '<button class="button button-primary button-fit" data-open-finance-form="payment" type="button">+ Enregistrer un paiement</button>' : '';
  const cancelHeader = hasPermission(user.role, 'finance.payment.cancel') ? '<th>Action</th>' : '';
  return renderShell(user, 'paiements', 'Paiements', `<section class="page-intro"><div><h2>Suivi des encaissements</h2><p>Consultez les paiements enregistrés par la clinique.</p></div>${createButton}</section><section class="panel table-panel" aria-labelledby="payments-title"><div class="panel-heading"><h2 id="payments-title">Derniers paiements <span class="count-badge" data-count="payments">${payments.length}</span></h2><input class="table-search" data-search="payments" type="search" placeholder="Rechercher un paiement" aria-label="Rechercher un paiement" /></div><div class="table-scroll"><table class="data-table"><thead><tr><th>Référence</th><th>Patient</th><th>Moyen</th><th>Date</th><th>Montant</th>${cancelHeader}</tr></thead><tbody data-table-body="payments">${renderPaymentRows(payments, user.role)}</tbody></table></div></section>${renderFinanceDialog('payment')}`);
}

// Présente l'espace de sauvegarde avant sa connexion au stockage réel.
function renderBackupsPage(user) {
  const backupActions = hasPermission(user.role, 'system.backup.create') ? '<button class="button button-primary button-fit" type="button">Lancer une sauvegarde</button><button class="button button-secondary button-fit" type="button">Restaurer une sauvegarde</button>' : '<span class="status status-muted">Consultation uniquement</span>';
  return renderShell(user, 'sauvegardes', 'Sauvegardes', `<section class="page-intro"><div><h2>Protection des données</h2><p>Préparez les sauvegardes et la restauration des données de la clinique.</p></div><div class="table-tools">${backupActions}</div></section><section class="backup-grid" aria-label="État des sauvegardes"><article class="panel backup-card"><span class="backup-icon">✓</span><div><h2>Dernière sauvegarde</h2><strong>18 juin 2026 à 23:00</strong><p>Base de données complète · 24,8 Mo</p></div><span class="status status-green">Réussie</span></article><article class="panel backup-card"><span class="backup-icon">↻</span><div><h2>Prochaine sauvegarde</h2><strong>19 juin 2026 à 23:00</strong><p>La planification automatique est activée.</p></div><span class="status status-blue">Planifiée</span></article></section><section class="panel module-placeholder backup-note"><span class="module-icon">↺</span><h2>Restauration sécurisée</h2><p>La restauration sera activée lorsque le stockage backend et les scripts de sauvegarde seront disponibles.</p></section>`);
}

// Affiche un tableau de bord réservé au suivi financier de la clinique.
export function renderFinanceDashboard(user) {
  const rows = invoices.map((invoice) => `<div class="finance-row"><div><strong>${escapeHtml(invoice.reference)}</strong><span>${escapeHtml(invoice.patient)} · ${escapeHtml(invoice.date)}</span></div><div class="finance-row-end"><strong>${escapeHtml(invoice.amount)}</strong><span class="status ${invoice.status === 'Payée' ? 'status-green' : 'status-blue'}">${escapeHtml(invoice.status)}</span></div></div>`).join('');
  return renderShell(user, 'dashboard', 'Tableau de bord financier', `<section class="welcome-card finance-welcome"><div><p class="eyebrow">Pilotage financier</p><h2>Bonjour, ${escapeHtml(user.name)}</h2><p>Suivez les recettes, les factures et les paiements de la clinique.</p></div><span class="welcome-icon">₣</span></section><section class="indicator-grid" aria-label="Indicateurs financiers">${financeIndicators.map(([label, value, detail]) => `<article class="indicator-card"><p>${label}</p><strong>${value}</strong><span>${detail}</span></article>`).join('')}</section><section class="dashboard-grid finance-dashboard-grid"><article class="panel"><div class="panel-heading"><h2>Dernières factures</h2><a href="#facturation">Voir toutes les factures</a></div>${rows}</article><article class="panel"><div class="panel-heading"><h2>Actions rapides</h2></div><div class="quick-actions"><a class="quick-action" href="#facturation"><span>＋</span><div><strong>Créer une facture</strong><small>Enregistrer une nouvelle prestation</small></div></a><a class="quick-action" href="#paiements"><span>₣</span><div><strong>Enregistrer un paiement</strong><small>Ajouter un encaissement</small></div></a><a class="quick-action" href="#sauvegardes"><span>↻</span><div><strong>Gérer les sauvegardes</strong><small>Protéger les données financières</small></div></a></div></article></section>`);
}

// Relie la recherche, les formulaires et l'export aux écrans financiers.
export function bindFinanceInteractions() {
  const invoiceSearch = document.querySelector('[data-search="invoices"]');
  const paymentSearch = document.querySelector('[data-search="payments"]');
  if (invoiceSearch) invoiceSearch.addEventListener('input', () => updateFinanceTable('invoices', invoices, renderInvoiceRows, invoiceSearch.value));
  if (paymentSearch) paymentSearch.addEventListener('input', () => updateFinanceTable('payments', payments, renderPaymentRows, paymentSearch.value));

  document.querySelector('[data-export-invoices]')?.addEventListener('click', () => {
    const csv = invoicesToCsv(invoices);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    link.download = 'factures-clinique.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  });

  document.querySelectorAll('[data-open-finance-form]').forEach((button) => button.addEventListener('click', () => { const modal = document.querySelector(`[data-finance-modal="${button.dataset.openFinanceForm}"]`); if (modal) modal.hidden = false; }));
  document.querySelectorAll('[data-close-finance-form]').forEach((button) => button.addEventListener('click', () => { button.closest('[data-finance-modal]').hidden = true; }));
  document.querySelectorAll('[data-finance-form]').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const error = form.querySelector('[data-finance-error]');
    if (!form.checkValidity()) { error.textContent = 'Veuillez remplir tous les champs obligatoires.'; return; }
    const donnees = Object.fromEntries(new FormData(form).entries());
    error.className = 'form-error';
    error.textContent = '';
    try {
      const amount = Number(String(donnees.amount).replace(/[^0-9]/g, ''));
      if (!Number.isInteger(amount) || amount <= 0) { error.textContent = 'Saisissez un montant entier valide.'; return; }
      const path = form.dataset.financeForm === 'invoice' ? '/facturation' : '/paiements';
      const body = form.dataset.financeForm === 'invoice'
        ? { patient_id: Number(donnees.patient_id), lignes: [{ libelle: donnees.label.trim(), quantite: 1, prix_unitaire: amount }] }
        : { facture_id: Number(donnees.facture_id), montant: amount, mode: donnees.method, reference_transaction: donnees.reference_transaction?.trim() || null };
      await apiRequest(path, { method: 'POST', body: JSON.stringify(body) });
      error.className = 'form-success';
      error.textContent = 'Enregistrement confirmé par le serveur.';
      form.reset();
      await syncFinanceFromApi(form.dataset.financeForm === 'invoice' ? 'facturation' : 'paiements');
    } catch (requestError) {
      error.className = 'form-error';
      error.textContent = requestError.message || 'Le serveur n’a pas accepté l’enregistrement.';
    }
  }));
}

// Charge les données réelles du backend. En cas d'indisponibilité, on conserve
// l'écran mais on signale l'échec au lieu de prétendre que les données locales
// sont persistées.
export async function syncFinanceFromApi(page) {
  try {
    if (page === 'facturation') {
      const result = await apiRequest('/facturation?limite=100');
      invoices = (result.factures || []).map(mapInvoice);
      updateFinanceTable('invoices', invoices, renderInvoiceRows, document.querySelector('[data-search="invoices"]')?.value || '');
    } else if (page === 'paiements') {
      const result = await apiRequest('/paiements?limite=100');
      payments = (result.paiements || []).map(mapPayment);
      updateFinanceTable('payments', payments, renderPaymentRows, document.querySelector('[data-search="payments"]')?.value || '');
    }
    return true;
  } catch (error) {
    console.warn(`Synchronisation finance ${page} impossible.`, error);
    const table = document.querySelector(`[data-table-body="${page === 'facturation' ? 'invoices' : 'payments'}"]`);
    if (table) table.insertAdjacentHTML('beforebegin', '<p class="form-error" role="alert">Les données réelles n’ont pas pu être chargées depuis le serveur.</p>');
    return false;
  }
}

// Actualise un tableau après une recherche sans recharger la page.
function updateFinanceTable(type, records, renderRows, query) {
  const body = document.querySelector(`[data-table-body="${type}"]`);
  const count = document.querySelector(`[data-count="${type}"]`);
  const filtered = filterFinanceRecords(records, query);
  if (body) body.innerHTML = renderRows(filtered) || '<tr><td colspan="6" class="empty-state">Aucun résultat trouvé.</td></tr>';
  if (count) count.textContent = filtered.length;
}

// Sélectionne l'écran financier demandé par la navigation.
export function renderFinancePage(user, page) {
  if (page === 'facturation') return renderInvoicesPage(user);
  if (page === 'paiements') return renderPaymentsPage(user);
  return renderBackupsPage(user);
}
