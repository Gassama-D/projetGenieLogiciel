import { renderNavigation } from '../../utils/navigation.js';
import { filterFinanceRecords, invoicesToCsv } from './finance-utils.js';
import { hasPermission } from '../../utils/permissions.js';
import { apiRequest } from '../../services/api.js';
import { welcomeGreeting } from '../../utils/greeting.js';

// État d'affichage local : il est remplacé dès que l'API renvoie les données.
// Aucune création ou modification ne doit être considérée comme enregistrée
// tant qu'elle n'a pas été acceptée par le backend.
let invoices = [];
let payments = [];

function formatAmount(value) {
  return `${Number(value || 0).toLocaleString('fr-FR')} GNF`;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(date);
}

function mapInvoice(item) {
  const total = Number(item.montant_total || 0);
  const paid = Number(item.montant_paye || 0);
  const engaged = Number(item.montant_engage ?? paid);
  return {
    id: item.id,
    patientId: item.patient_id,
    patientIdentifiant: item.patient_identifiant || '',
    reference: item.reference,
    patient: `${item.patient_prenom || ''} ${item.patient_nom || ''}`.trim() || item.patient_identifiant || 'Patient',
    date: formatDate(item.created_at),
    amount: formatAmount(total),
    amountValue: total,
    paidValue: paid,
    engagedValue: engaged,
    balanceValue: Math.max(0, total - engaged),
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
    // Le détail dédié n'existe pas encore : ne pas afficher un second bouton
    // « Détails » qui déclencherait en réalité la même impression.
    const actions = `<button class="table-action action-edit" data-invoice-print="${Number(invoice.id)}" type="button">Télécharger / imprimer</button>${hasPermission(role, 'finance.invoice.update') ? `<button class="table-action" data-invoice-edit="${Number(invoice.id)}" type="button">Modifier</button>` : ''}`;
    return `<tr><td data-label="Référence"><strong>${escapeHtml(invoice.reference)}</strong></td><td data-label="Client"><span class="finance-client">${escapeHtml(invoice.patient)}</span>${invoice.patientIdentifiant ? `<small class="finance-client-id">${escapeHtml(invoice.patientIdentifiant)}</small>` : ''}</td><td data-label="Date">${escapeHtml(invoice.date)}</td><td data-label="Montant"><strong>${escapeHtml(invoice.amount)}</strong></td><td data-label="Statut"><span class="status ${invoice.status === 'Payée' ? 'status-green' : invoice.status === 'Partielle' ? 'status-blue' : 'status-muted'}">${escapeHtml(invoice.status)}</span></td><td data-label="Actions" class="table-actions">${actions}</td></tr>`;
  }).join('');
}

// Construit les lignes visibles du tableau des paiements.
function renderPaymentRows(records, role = 'Personnel financier') {
  const peutTraiter = hasPermission(role, 'finance.payment.create');
  return records.map((payment) => {
    const status = String(payment.status || 'En attente');
    const statusClass = status.toLowerCase() === 'vérifié' ? 'status-green' : status.toLowerCase() === 'refusé' ? 'status-muted' : 'status-blue';
    const actions = status === 'En attente' && peutTraiter
      ? `<button class="table-action" data-payment-verify="${Number(payment.id)}" type="button">Vérifier</button><button class="table-action table-action-danger" data-payment-refuse="${Number(payment.id)}" type="button">Refuser</button>`
      : status === 'Vérifié' ? `<button class="table-action" data-payment-receipt="${Number(payment.id)}" type="button">Reçu</button>` : '';
    return `<tr><td data-label="Référence"><strong>${escapeHtml(payment.reference)}</strong></td><td data-label="Facture / client">${escapeHtml(payment.patient)}</td><td data-label="Moyen">${escapeHtml(payment.method)}</td><td data-label="Date">${escapeHtml(payment.date)}</td><td data-label="Montant"><strong>${escapeHtml(payment.amount)}</strong></td><td data-label="Statut"><span class="status ${statusClass}">${escapeHtml(status)}</span></td>${actions ? `<td data-label="Actions" class="table-actions">${actions}</td>` : ''}</tr>`;
  }).join('');
}

function renderFinanceDialog(type) {
  const isInvoice = type === 'invoice';
  const fields = isInvoice
    ? '<p class="finance-form-intro">Une facture par passage en caisse. Choisissez un client, puis ajoutez tous les articles achetés pendant ce passage.</p><label for="invoice-patient-search">Rechercher le client</label><input id="invoice-patient-search" data-patient-search type="search" autocomplete="off" placeholder="Nom, prénom ou code patient" /><label for="invoice-patient">Client</label><select id="invoice-patient" name="patient_id" required><option value="">Choisir un client</option></select><div class="finance-lines-heading"><h3>Articles de ce passage</h3><button class="button button-secondary button-fit" data-add-invoice-line type="button">+ Ajouter un article</button></div><div class="invoice-lines" data-invoice-lines></div><datalist id="invoice-product-options"></datalist>'
    : '<p class="finance-form-intro">Sélectionnez une facture : le client et le solde restant s’affichent ensemble.</p><label for="payment-invoice">Facture et client</label><select id="payment-invoice" data-payment-invoice name="facture_id" required><option value="">Choisir une facture à régler</option></select><label for="payment-amount">Montant reçu (GNF)</label><input id="payment-amount" data-payment-amount name="amount" required inputmode="numeric" type="number" min="1" step="1" placeholder="Ex. 125000" /><label for="payment-method">Moyen de paiement</label><select id="payment-method" data-payment-method name="method" required><option value="">Choisir un moyen</option><option>Espèces</option><option>Orange Money</option></select><div class="finance-reference-wrap" data-reference-wrap hidden><label for="payment-transaction">Référence Orange Money</label><input id="payment-transaction" name="reference_transaction" maxlength="120" autocomplete="off" disabled placeholder="Saisir la référence de la transaction" /></div>';
  return `<div class="finance-modal" data-finance-modal="${type}" hidden><button class="finance-modal-backdrop" data-close-finance-form type="button" aria-label="Fermer la fenêtre"></button><div class="finance-modal-card" role="dialog" aria-modal="true" aria-labelledby="${type}-form-title"><div class="panel-heading"><div><p class="eyebrow">${isInvoice ? 'Facturation' : 'Encaissement'}</p><h2 id="${type}-form-title">${isInvoice ? 'Nouvelle facture' : 'Enregistrer un paiement'}</h2></div><button class="modal-close" data-close-finance-form type="button" aria-label="Fermer">×</button></div><form data-finance-form="${type}" novalidate>${fields}<p class="form-error" data-finance-error role="alert"></p><div class="finance-form-actions"><button class="button button-secondary button-fit" data-close-finance-form type="button">Annuler</button><button class="button button-primary button-fit" type="submit">Enregistrer</button></div></form></div></div>`;
}

function renderInvoiceLine() {
  return `<fieldset class="invoice-line" data-invoice-line><legend>Article <span data-line-number></span></legend><button class="modal-close invoice-line-remove" data-remove-invoice-line type="button" aria-label="Retirer cet article">×</button><label>Type d’article<select data-line-type><option value="product">Produit du catalogue</option><option value="service">Prestation / acte</option></select></label><label data-product-wrap>Rechercher un produit<input data-product-search list="invoice-product-options" required autocomplete="off" placeholder="Nom ou référence du produit" /></label><label data-service-wrap hidden>Nom de la prestation<input data-service-label maxlength="150" placeholder="Ex. Consultation générale" disabled /></label><input data-product-id type="hidden" /><div class="invoice-line-numbers"><label>Quantité<input name="line_quantity" required type="number" min="1" step="1" value="1" inputmode="numeric" /></label><label data-product-price-wrap>Prix catalogue (GNF)<input data-product-price type="text" value="Choisir un produit" readonly /></label><label data-service-price-wrap hidden>Prix unitaire (GNF)<input data-service-price name="line_price" type="number" min="1" step="1" placeholder="Ex. 125000" inputmode="numeric" disabled /></label></div><small class="finance-product-note" data-product-note>Le prix est repris du catalogue.</small></fieldset>`;
}

// Affiche la page de facturation avec recherche et export des données chargées.
function renderInvoicesPage(user) {
  const createButton = hasPermission(user.role, 'finance.invoice.create') ? '<button class="button button-primary button-fit" data-open-finance-form="invoice" type="button">+ Nouvelle facture</button>' : '';
  const exportButton = hasPermission(user.role, 'finance.export') ? '<button class="button button-secondary button-fit" data-export-invoices type="button">Exporter la liste CSV</button>' : '';
  return renderShell(user, 'facturation', 'Facturation', `<section class="finance-summary" aria-label="Résumé financier" data-finance-summary><article class="finance-card"><span>Montant facturé</span><strong data-summary-total>—</strong><small>Sur les factures chargées</small></article><article class="finance-card"><span>À régler</span><strong data-summary-balance>—</strong><small>Solde des factures</small></article><article class="finance-card"><span>Factures affichées</span><strong data-summary-count>${invoices.length}</strong><small>Une facture par passage en caisse</small></article></section><section class="panel table-panel" aria-labelledby="invoices-title"><div class="panel-heading"><div><p class="eyebrow">Historique des passages</p><h2 id="invoices-title">Factures récentes <span class="count-badge" data-count="invoices">${invoices.length}</span></h2></div><div class="table-tools"><input class="table-search" data-search="invoices" type="search" placeholder="Client, code ou référence" aria-label="Rechercher une facture" />${createButton}${exportButton}</div></div><div class="table-scroll"><table class="data-table finance-table"><thead><tr><th>Référence</th><th>Client</th><th>Date</th><th>Montant</th><th>Statut</th><th>Document</th></tr></thead><tbody data-table-body="invoices">${renderInvoiceRows(invoices, user.role)}</tbody></table></div></section>${renderFinanceDialog('invoice')}`);
}

// Affiche l'historique des paiements avec recherche.
function renderPaymentsPage(user) {
  const createButton = hasPermission(user.role, 'finance.payment.create') ? '<button class="button button-primary button-fit" data-open-finance-form="payment" type="button">+ Enregistrer un paiement</button>' : '';
  const cancelHeader = hasPermission(user.role, 'finance.payment.create') ? '<th>Actions</th>' : '<th>Reçu</th>';
  return renderShell(user, 'paiements', 'Paiements', `<section class="page-intro"><div><p class="eyebrow">Caisse de la clinique</p><h2>Suivi des encaissements</h2><p>Chaque paiement est rattaché à une facture et à son client.</p></div>${createButton}</section><section class="panel table-panel" aria-labelledby="payments-title"><div class="panel-heading"><div><p class="eyebrow">Historique</p><h2 id="payments-title">Derniers paiements <span class="count-badge" data-count="payments">${payments.length}</span></h2></div><input class="table-search" data-search="payments" type="search" placeholder="Facture, client ou mode" aria-label="Rechercher un paiement" /></div><div class="table-scroll"><table class="data-table finance-table"><thead><tr><th>Référence</th><th>Facture / client</th><th>Moyen</th><th>Date</th><th>Montant</th><th>Statut</th>${cancelHeader}</tr></thead><tbody data-table-body="payments">${renderPaymentRows(payments, user.role)}</tbody></table></div></section>${renderFinanceDialog('payment')}`);
}

// Présente l'espace de sauvegarde avant sa connexion au stockage réel.
function renderBackupsPage(user) {
  const actions = hasPermission(user.role, 'system.backup.create') ? '<span class="status status-muted">Actions indisponibles</span>' : '<span class="status status-muted">Consultation uniquement</span>';
  return renderShell(user, 'sauvegardes', 'Sauvegardes', `<section class="page-intro"><div><h2>Protection des données</h2><p>Consultez l’état des sauvegardes disponibles.</p></div>${actions}</section><section class="panel backup-note"><span class="module-icon">↻</span><h2>Gestion des sauvegardes</h2><p>Le serveur fournit le nombre de sauvegardes, mais ne propose pas encore d’API pour en lancer ou restaurer une. Ces commandes resteront désactivées jusqu’à la mise en place des routes sécurisées.</p></section>`);
}

// Affiche un tableau de bord réservé au suivi financier de la clinique.
export function renderFinanceDashboard(user) {
  const createInvoice = hasPermission(user.role, 'finance.invoice.create') ? '<a class="quick-action" href="#facturation"><span>＋</span><div><strong>Créer une facture</strong><small>Enregistrer une nouvelle prestation</small></div></a>' : '';
  const recordPayment = hasPermission(user.role, 'finance.payment.create') ? '<a class="quick-action" href="#paiements"><span>₣</span><div><strong>Enregistrer un paiement</strong><small>Ajouter un encaissement</small></div></a>' : '';
  return renderShell(user, 'dashboard', 'Tableau de bord financier', `<section class="welcome-card finance-welcome"><div><p class="eyebrow">Pilotage financier</p><h2>${escapeHtml(welcomeGreeting(user))}</h2><p>Suivez les recettes, les factures et les paiements de la clinique.</p></div><span class="welcome-icon">₣</span></section><section class="indicator-grid" aria-label="Indicateurs financiers" data-finance-dashboard-indicators><article class="indicator-card"><p>Montant facturé</p><strong>—</strong><span>Chargement depuis le serveur…</span></article><article class="indicator-card"><p>Solde à régler</p><strong>—</strong><span>Chargement depuis le serveur…</span></article><article class="indicator-card"><p>Paiements vérifiés</p><strong>—</strong><span>Chargement depuis le serveur…</span></article><article class="indicator-card"><p>Taux encaissé</p><strong>—</strong><span>Calculé sur les factures chargées</span></article></section><section class="dashboard-grid finance-dashboard-grid"><article class="panel"><div class="panel-heading"><h2>Dernières factures</h2><a href="#facturation">Voir toutes les factures</a></div><div data-finance-dashboard-invoices class="empty-state">Chargement des factures…</div></article><article class="panel"><div class="panel-heading"><h2>Actions rapides</h2></div><div class="quick-actions">${createInvoice}${recordPayment}</div></article></section>`);
}

export async function syncFinanceDashboardFromApi() {
  const indicators = document.querySelector('[data-finance-dashboard-indicators]');
  const latestInvoices = document.querySelector('[data-finance-dashboard-invoices]');
  if (!indicators || !latestInvoices) return false;
  try {
    const [invoiceResult, paymentResult] = await Promise.all([
      apiRequest('/facturation?limite=100'),
      apiRequest('/paiements?limite=100'),
    ]);
    const loadedInvoices = (invoiceResult.factures || []).map(mapInvoice);
    invoices = loadedInvoices;
    const total = loadedInvoices.reduce((sum, invoice) => sum + invoice.amountValue, 0);
    const balance = loadedInvoices.reduce((sum, invoice) => sum + invoice.balanceValue, 0);
    const engaged = loadedInvoices.reduce((sum, invoice) => sum + invoice.engagedValue, 0);
    const verifiedPayments = (paymentResult.paiements || []).filter((payment) => String(payment.statut || '').toLowerCase() === 'vérifié');
    const received = verifiedPayments.reduce((sum, payment) => sum + Number(payment.montant || 0), 0);
    const rate = total > 0 ? Math.min(100, Math.round((engaged / total) * 100)) : 0;
    indicators.innerHTML = `<article class="indicator-card"><p>Montant facturé</p><strong>${escapeHtml(formatAmount(total))}</strong><span>${loadedInvoices.length} facture${loadedInvoices.length === 1 ? '' : 's'} chargée${loadedInvoices.length === 1 ? '' : 's'}</span></article><article class="indicator-card"><p>Solde à régler</p><strong>${escapeHtml(formatAmount(balance))}</strong><span>Solde cumulé restant</span></article><article class="indicator-card"><p>Paiements vérifiés</p><strong>${escapeHtml(formatAmount(received))}</strong><span>${verifiedPayments.length} paiement${verifiedPayments.length === 1 ? '' : 's'} vérifié${verifiedPayments.length === 1 ? '' : 's'}</span></article><article class="indicator-card"><p>Taux encaissé</p><strong>${rate} %</strong><span>Montants enregistrés sur factures</span></article>`;
    latestInvoices.innerHTML = loadedInvoices.slice(0, 5).map((invoice) => `<div class="finance-row"><div><strong>${escapeHtml(invoice.reference)}</strong><span>${escapeHtml(invoice.patient)} · ${escapeHtml(invoice.date)}</span></div><div class="finance-row-end"><strong>${escapeHtml(invoice.amount)}</strong><span class="status ${invoice.status === 'Payée' ? 'status-green' : invoice.status === 'Partielle' ? 'status-blue' : 'status-muted'}">${escapeHtml(invoice.status)}</span></div></div>`).join('') || '<p class="empty-state">Aucune facture enregistrée.</p>';
    return true;
  } catch (error) {
    console.warn('Chargement du tableau de bord financier impossible.', error);
    indicators.innerHTML = '<p class="form-error" role="alert">Les indicateurs n’ont pas pu être chargés depuis le serveur.</p>';
    latestInvoices.textContent = 'Les factures n’ont pas pu être chargées depuis le serveur.';
    return false;
  }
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

  document.querySelectorAll('[data-open-finance-form]').forEach((button) => button.addEventListener('click', async () => {
    const type = button.dataset.openFinanceForm;
    const modal = document.querySelector(`[data-finance-modal="${type}"]`);
    if (!modal) return;
    if (type === 'invoice') resetInvoiceEditor(modal);
    modal.hidden = false;
    modal.querySelector('input, select, button')?.focus();
    if (type === 'invoice') await chargerPatientsFacturation(modal);
    else await syncFinanceFromApi('paiements');
  }));
  document.querySelectorAll('[data-close-finance-form]').forEach((button) => button.addEventListener('click', () => { button.closest('[data-finance-modal]').hidden = true; }));
  document.querySelectorAll('[data-finance-modal]').forEach((modal) => modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.hidden = true;
  }));
  document.querySelector('[data-add-invoice-line]')?.addEventListener('click', () => {
    const lines = document.querySelector('[data-invoice-lines]');
    if (lines) { lines.insertAdjacentHTML('beforeend', renderInvoiceLine()); numberedInvoiceLines(lines); }
  });
  document.querySelector('[data-invoice-lines]')?.addEventListener('click', (event) => {
    if (event.target.closest('[data-remove-invoice-line]')) {
      const lines = document.querySelector('[data-invoice-lines]');
      const row = event.target.closest('[data-invoice-line]');
      if (lines?.querySelectorAll('[data-invoice-line]').length > 1) row?.remove();
      numberedInvoiceLines(lines);
    }
  });
  document.querySelector('[data-invoice-lines]')?.addEventListener('input', (event) => {
    if (event.target.matches('[data-product-search]')) {
      event.target.closest('[data-invoice-line]').querySelector('[data-product-id]').value = '';
      event.target.closest('[data-invoice-line]').querySelector('[data-product-price]').value = 'Choisir un produit';
      window.clearTimeout(productSearchTimer);
      productSearchTimer = window.setTimeout(() => rechercherProduitsFacturation(event.target.value), 220);
    }
  });
  document.querySelector('[data-invoice-lines]')?.addEventListener('change', (event) => {
    const line = event.target.closest('[data-invoice-line]');
    if (!line) return;
    if (event.target.matches('[data-line-type]')) {
      setInvoiceLineType(line, event.target.value);
    } else if (event.target.matches('[data-product-search]')) {
      selectionnerProduitFacturation(line, event.target.value);
    }
  });
  document.querySelector('[data-payment-method]')?.addEventListener('change', (event) => setPaymentReferenceState(event.target.value));
  document.querySelector('[data-payment-invoice]')?.addEventListener('change', (event) => {
    const invoice = invoices.find((item) => String(item.id) === event.target.value);
    const amount = document.querySelector('[data-payment-amount]');
    if (amount && invoice) amount.value = String(Math.round(invoice.balanceValue));
  });
  document.querySelector('[data-patient-search]')?.addEventListener('input', (event) => {
    const query = event.target.value;
    filtrerPatientsSelect(query);
    window.clearTimeout(patientSearchTimer);
    patientSearchTimer = window.setTimeout(() => rechercherPatientsFacturation(query), 250);
  });
  document.querySelector('[data-table-body="invoices"]')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-invoice-print], [data-invoice-edit]');
    if (!button) return;
    if (button.dataset.invoiceEdit) chargerFacturePourModification(button.dataset.invoiceEdit);
    else imprimerFacture(button.dataset.invoicePrint);
  });
  document.querySelector('[data-table-body="payments"]')?.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-payment-verify], [data-payment-refuse], [data-payment-receipt]');
    if (!button) return;
    const id = button.dataset.paymentVerify || button.dataset.paymentRefuse || button.dataset.paymentReceipt;
    if (button.dataset.paymentReceipt) { await imprimerRecuPaiement(id); return; }
    const operation = button.dataset.paymentVerify ? 'verifier' : 'refuser';
    button.disabled = true;
    try {
      await apiRequest(`/paiements/${encodeURIComponent(id)}/${operation}`, { method: 'POST' });
      await syncFinanceFromApi('paiements');
    } catch (error) {
      button.disabled = false;
      const table = document.querySelector('[data-table-body="payments"]');
      table?.insertAdjacentHTML('beforebegin', `<p class="form-error" role="alert">${escapeHtml(error.message || 'Le paiement n’a pas pu être traité.')}</p>`);
    }
  });
  document.querySelectorAll('[data-finance-form]').forEach((form) => form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const error = form.querySelector('[data-finance-error]');
    if (!form.checkValidity()) { error.textContent = 'Veuillez remplir tous les champs obligatoires.'; return; }
    const donnees = Object.fromEntries(new FormData(form).entries());
    error.className = 'form-error';
    error.textContent = '';
    try {
      const isInvoice = form.dataset.financeForm === 'invoice';
      const amount = isInvoice ? null : Number(String(donnees.amount).replace(/[^0-9]/g, ''));
      if (!isInvoice && (!Number.isInteger(amount) || amount <= 0)) { error.textContent = 'Saisissez un montant entier valide.'; return; }
      const path = isInvoice ? (form.dataset.invoiceId ? `/facturation/${encodeURIComponent(form.dataset.invoiceId)}` : '/facturation') : '/paiements';
      const body = isInvoice
        ? { patient_id: Number(donnees.patient_id), lignes: [...form.querySelectorAll('[data-invoice-line]')].map((line) => {
          const produitId = Number(line.querySelector('[data-product-id]').value);
          return produitId
            ? { produit_id: produitId, quantite: Number(line.querySelector('[name="line_quantity"]').value) }
            : { libelle: line.querySelector('[data-service-label]').value.trim(), quantite: Number(line.querySelector('[name="line_quantity"]').value), prix_unitaire: Number(line.querySelector('[data-service-price]').value) };
        }) }
        : { facture_id: Number(donnees.facture_id), montant: amount, mode: donnees.method, reference_transaction: donnees.method === 'Orange Money' ? donnees.reference_transaction?.trim() || null : null };
      await apiRequest(path, { method: isInvoice && form.dataset.invoiceId ? 'PUT' : 'POST', body: JSON.stringify(body) });
      error.className = 'form-success';
      error.textContent = 'Enregistrement confirmé par le serveur.';
      form.reset();
      if (form.dataset.financeForm === 'invoice') {
        delete form.dataset.invoiceId;
        document.querySelector('#invoice-form-title').textContent = 'Nouvelle facture';
        const lines = form.querySelector('[data-invoice-lines]');
        if (lines) { lines.innerHTML = renderInvoiceLine(); numberedInvoiceLines(lines); }
        filtrerPatientsSelect('');
      }
      setPaymentReferenceState('');
      await syncFinanceFromApi(form.dataset.financeForm === 'invoice' ? 'facturation' : 'paiements');
    } catch (requestError) {
      error.className = 'form-error';
      error.textContent = requestError.message || 'Le serveur n’a pas accepté l’enregistrement.';
    }
  }));
}

let patientsFacturation = [];
let patientSearchTimer = 0;
let patientSearchRequest = 0;
let produitsFacturation = [];
let productSearchTimer = 0;
let productSearchRequest = 0;

function resetInvoiceEditor(modal) {
  const form = modal.querySelector('[data-finance-form="invoice"]');
  delete form.dataset.invoiceId;
  modal.querySelector('#invoice-patient').disabled = false;
  document.querySelector('#invoice-form-title').textContent = 'Nouvelle facture';
  form.reset();
  modal.querySelector('[data-finance-error]').textContent = '';
  const lines = modal.querySelector('[data-invoice-lines]');
  if (lines) { lines.innerHTML = renderInvoiceLine(); numberedInvoiceLines(lines); }
}

async function chargerFacturePourModification(id) {
  const modal = document.querySelector('[data-finance-modal="invoice"]');
  if (!modal) return;
  modal.hidden = false;
  const form = modal.querySelector('[data-finance-form="invoice"]');
  resetInvoiceEditor(modal);
  const error = modal.querySelector('[data-finance-error]');
  try {
    await chargerPatientsFacturation(modal);
    const facture = await apiRequest(`/facturation/${encodeURIComponent(id)}`);
    form.dataset.invoiceId = String(id);
    document.querySelector('#invoice-form-title').textContent = `Modifier ${facture.reference || 'la facture'}`;
    const patientSelect = modal.querySelector('#invoice-patient');
    patientSelect.value = String(facture.patient_id);
    patientSelect.disabled = true;
    const lines = modal.querySelector('[data-invoice-lines]');
    lines.innerHTML = '';
    for (const item of facture.lignes || []) {
      lines.insertAdjacentHTML('beforeend', renderInvoiceLine());
      const line = lines.lastElementChild;
      line.querySelector('[name="line_quantity"]').value = String(item.quantite);
      if (item.produit_id) {
        const product = produitsFacturation.find((candidate) => Number(candidate.id) === Number(item.produit_id));
        const label = product ? `${product.nom}${product.reference ? ` · ${product.reference}` : ''}` : item.libelle || `Produit ${item.produit_id}`;
        line.querySelector('[data-product-search]').value = label;
        line.querySelector('[data-product-id]').value = String(item.produit_id);
        line.querySelector('[data-product-price]').value = formatAmount(product?.prix_vente ?? item.prix_unitaire);
      } else {
        setInvoiceLineType(line, 'service');
        line.querySelector('[data-service-label]').value = item.libelle || '';
        line.querySelector('[data-service-price]').value = String(item.prix_unitaire || '');
      }
    }
    numberedInvoiceLines(lines);
  } catch (requestError) {
    error.textContent = requestError.message || 'La facture ne peut pas être chargée pour modification.';
  }
}

function numberedInvoiceLines(container) {
  container?.querySelectorAll('[data-invoice-line]').forEach((line, index) => {
    line.querySelector('[data-line-number]').textContent = String(index + 1);
    const remove = line.querySelector('[data-remove-invoice-line]');
    if (remove) remove.disabled = container.querySelectorAll('[data-invoice-line]').length <= 1;
  });
}

async function chargerPatientsFacturation(modal) {
  const select = modal.querySelector('#invoice-patient');
  const lines = modal.querySelector('[data-invoice-lines]');
  if (lines && !lines.children.length) { lines.innerHTML = renderInvoiceLine(); numberedInvoiceLines(lines); }
  try {
    const result = await apiRequest('/facturation/patients?limite=100');
    patientsFacturation = result.patients || [];
    remplirPatientsSelect(select, patientsFacturation);
    await rechercherProduitsFacturation('');
  } catch (error) {
    const message = modal.querySelector('[data-finance-error]');
    if (message) message.textContent = error.message || 'La liste des clients n’a pas pu être chargée.';
  }
}

async function rechercherPatientsFacturation(query) {
  const requestId = ++patientSearchRequest;
  try {
    const result = await apiRequest(`/facturation/patients?q=${encodeURIComponent(String(query || '').trim())}&limite=100`);
    if (requestId !== patientSearchRequest) return;
    patientsFacturation = result.patients || [];
    remplirPatientsSelect(document.querySelector('#invoice-patient'), patientsFacturation);
  } catch (error) {
    const message = document.querySelector('[data-finance-modal="invoice"] [data-finance-error]');
    if (message) message.textContent = error.message || 'La recherche de client a échoué.';
  }
}

async function rechercherProduitsFacturation(query) {
  const requestId = ++productSearchRequest;
  try {
    const result = await apiRequest(`/facturation/produits?q=${encodeURIComponent(String(query || '').trim())}&limite=100`);
    if (requestId !== productSearchRequest) return;
    produitsFacturation = result.produits || [];
    const list = document.querySelector('#invoice-product-options');
    if (list) list.innerHTML = produitsFacturation.map((product) => {
      const label = `${product.nom}${product.reference ? ` · ${product.reference}` : ''}`;
      return `<option value="${escapeHtml(label)}"></option>`;
    }).join('');
  } catch (error) {
    const message = document.querySelector('[data-finance-modal="invoice"] [data-finance-error]');
    if (message) message.textContent = error.message || 'La recherche de produits a échoué.';
  }
}

function selectionnerProduitFacturation(line, value) {
  const product = produitsFacturation.find((item) => `${item.nom}${item.reference ? ` · ${item.reference}` : ''}` === value);
  const input = line.querySelector('[data-product-search]');
  if (input) input.setCustomValidity(product ? '' : 'Choisissez un produit dans les suggestions du catalogue.');
  line.querySelector('[data-product-id]').value = product ? String(product.id) : '';
  line.querySelector('[data-product-price]').value = product ? formatAmount(product.prix_vente) : 'Choisir un produit';
  if (!product && input) input.value = '';
}

function setInvoiceLineType(line, type) {
  const isProduct = type === 'product';
  const productWrap = line.querySelector('[data-product-wrap]');
  const serviceWrap = line.querySelector('[data-service-wrap]');
  const productPriceWrap = line.querySelector('[data-product-price-wrap]');
  const servicePriceWrap = line.querySelector('[data-service-price-wrap]');
  const productSearch = line.querySelector('[data-product-search]');
  const serviceLabel = line.querySelector('[data-service-label]');
  const servicePrice = line.querySelector('[data-service-price]');
  productWrap.hidden = !isProduct;
  serviceWrap.hidden = isProduct;
  productPriceWrap.hidden = !isProduct;
  servicePriceWrap.hidden = isProduct;
  productSearch.disabled = !isProduct;
  productSearch.required = isProduct;
  productSearch.setCustomValidity('');
  serviceLabel.disabled = isProduct;
  serviceLabel.required = !isProduct;
  servicePrice.disabled = isProduct;
  servicePrice.required = !isProduct;
  line.querySelector('[data-product-id]').value = '';
  line.querySelector('[data-product-price]').value = 'Choisir un produit';
  productSearch.value = '';
}

function remplirPatientsSelect(select, patients) {
  if (!select) return;
  const current = select.value;
  select.innerHTML = '<option value="">Choisir un client</option>' + patients.map((patient) => {
    const name = `${patient.prenom || ''} ${patient.nom || ''}`.trim() || patient.identifiant;
    return `<option value="${Number(patient.id)}">${escapeHtml(name)}${patient.identifiant ? ` · ${escapeHtml(patient.identifiant)}` : ''}</option>`;
  }).join('');
  if (current && [...select.options].some((option) => option.value === current)) select.value = current;
}

function filtrerPatientsSelect(query) {
  const select = document.querySelector('#invoice-patient');
  const q = String(query || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const filtered = patientsFacturation.filter((patient) => `${patient.prenom || ''} ${patient.nom || ''} ${patient.identifiant || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(q));
  remplirPatientsSelect(select, filtered);
}

function setPaymentReferenceState(method) {
  const wrap = document.querySelector('[data-reference-wrap]');
  const input = document.querySelector('#payment-transaction');
  const useReference = method === 'Orange Money';
  if (wrap) wrap.hidden = !useReference;
  if (input) { input.required = useReference; input.disabled = !useReference; if (!useReference) input.value = ''; }
}

function updatePaymentInvoiceOptions() {
  const select = document.querySelector('[data-payment-invoice]');
  if (!select) return;
  const current = select.value;
  const available = invoices.filter((invoice) => invoice.balanceValue > 0);
  select.innerHTML = '<option value="">Choisir une facture à régler</option>' + available.map((invoice) =>
    `<option value="${Number(invoice.id)}">${escapeHtml(invoice.reference)} · ${escapeHtml(invoice.patient)} · solde ${escapeHtml(formatAmount(invoice.balanceValue))}</option>`).join('');
  if (current && available.some((invoice) => String(invoice.id) === current)) select.value = current;
}

async function imprimerFacture(id) {
  // Ouvrir pendant le clic utilisateur évite le blocage des fenêtres contextuelles.
  const printWindow = window.open('', '_blank');
  if (!printWindow) { window.alert('Autorisez les fenêtres contextuelles pour générer la facture.'); return; }
  printWindow.document.write('<title>Préparation de la facture…</title><p style="font:16px sans-serif;padding:24px">Préparation de la facture…</p>');
  try {
    const facture = await apiRequest(`/facturation/${encodeURIComponent(id)}`);
    const patient = `${facture.patient_prenom || ''} ${facture.patient_nom || ''}`.trim() || facture.patient_identifiant || 'Client';
    const lignes = (facture.lignes || []).map((line) => `<tr><td>${escapeHtml(line.libelle)}</td><td class="number">${Number(line.quantite)}</td><td class="number">${formatAmount(line.prix_unitaire)}</td><td class="number">${formatAmount(Number(line.prix_unitaire) * Number(line.quantite))}</td></tr>`).join('');
    const total = Number(facture.montant_total || 0);
    const paid = Number(facture.montant_paye || 0);
    const engaged = Number(facture.montant_engage ?? paid);
    const issued = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(facture.created_at || Date.now()));
    const logo = new URL('../../assets/logo-clinique.jpg', import.meta.url).href;
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${escapeHtml(facture.reference)} - ${escapeHtml(patient)}</title><style>
      @page{size:A4;margin:18mm}*{box-sizing:border-box}body{font:14px Arial,sans-serif;color:#1d3445;margin:0}header{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #168b76;padding-bottom:18px}.brand{display:flex;align-items:center;gap:14px}.brand img{width:76px;height:76px;object-fit:contain}.brand h1{margin:0;color:#12467a;font-size:24px}.brand p,small{margin:5px 0 0;color:#627686}.doc-title{text-align:right}.doc-title h2{margin:0;color:#12467a;font-size:26px}.meta{margin:25px 0;display:grid;grid-template-columns:1fr 1fr;gap:18px}.box{border:1px solid #dce8ef;border-radius:8px;padding:15px}.box strong{display:block;margin-bottom:6px;color:#12467a}.box p{margin:5px 0}.client{font-size:16px;font-weight:bold}.items{width:100%;table-layout:fixed;border-collapse:collapse;margin-top:14px}.items col.item-description{width:48%}.items col.item-quantity{width:10%}.items col.item-unit{width:21%}.items col.item-total{width:21%}.items th{background:#eaf2f7;color:#12467a;text-align:left}.items th,.items td{padding:12px 10px;border-bottom:1px solid #dce8ef}.items th.number,.items td.number{text-align:right;white-space:nowrap}.totals{width:min(100%,340px);margin:20px 0 0 auto}.totals div{display:flex;justify-content:space-between;padding:7px 0}.grand{border-top:2px solid #12467a;margin-top:6px;padding-top:12px!important;color:#12467a;font-size:18px;font-weight:bold}.balance{color:#ad5326;font-weight:bold}.footer{position:fixed;bottom:0;left:0;right:0;border-top:1px solid #dce8ef;padding-top:10px;color:#657989;font-size:11px;display:flex;justify-content:space-between}.print{margin:20px 0;padding:11px 18px;background:#12467a;color:#fff;border:0;border-radius:6px;font-weight:bold}@media print{.print{display:none}.footer{position:fixed}}
      </style></head><body><header><div class="brand"><img src="${logo}" alt="Logo Clinique Docteur Touré"><div><h1>Clinique Docteur Touré</h1><p>Facture de soins et prestations</p></div></div><div class="doc-title"><h2>FACTURE</h2><strong>${escapeHtml(facture.reference)}</strong></div></header><section class="meta"><div class="box"><strong>Facturé à</strong><p class="client">${escapeHtml(patient)}</p><p>Code client : ${escapeHtml(facture.patient_identifiant || '—')}</p></div><div class="box"><strong>Informations du document</strong><p>Date d’émission : ${escapeHtml(issued)}</p><p>État : ${escapeHtml(facture.statut || 'Impayée')}</p></div></section><table class="items"><colgroup><col class="item-description"><col class="item-quantity"><col class="item-unit"><col class="item-total"></colgroup><thead><tr><th>Produit / prestation</th><th class="number">Qté</th><th class="number">Prix unitaire</th><th class="number">Total</th></tr></thead><tbody>${lignes || '<tr><td colspan="4">Aucune ligne de facture</td></tr>'}</tbody></table><section class="totals"><div class="grand"><span>Total facture</span><span>${formatAmount(total)}</span></div><div><span>Déjà réglé</span><span>${formatAmount(paid)}</span></div><div><span>Paiement en attente</span><span>${formatAmount(Math.max(0, engaged - paid))}</span></div><div class="balance"><span>Solde à régler</span><span>${formatAmount(Math.max(0, total - engaged))}</span></div></section><button class="print" onclick="window.print()">Imprimer / Enregistrer en PDF</button><footer class="footer"><span>Clinique Docteur Touré · Document généré le ${escapeHtml(issued)}</span><span>${escapeHtml(facture.reference)}</span></footer><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250))</script></body></html>`);
    printWindow.document.close();
  } catch (error) {
    printWindow.document.body.innerHTML = `<p style="font:16px sans-serif;color:#a83232;padding:24px">${escapeHtml(error.message || 'Impossible de générer la facture.')}</p>`;
  }
}

async function imprimerRecuPaiement(id) {
  const printWindow = window.open('', '_blank');
  if (!printWindow) { window.alert('Autorisez les fenêtres contextuelles pour générer le reçu.'); return; }
  try {
    const recu = await apiRequest(`/paiements/${encodeURIComponent(id)}/recu`);
    const paiement = recu.paiement || {};
    const facture = recu.facture || {};
    const client = `${facture.prenom || ''} ${facture.nom || ''}`.trim() || facture.identifiant || 'Client';
    const date = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(paiement.created_at || Date.now()));
    printWindow.document.open();
    printWindow.document.write(`<!doctype html><html lang="fr"><meta charset="utf-8"><title>Reçu ${escapeHtml(recu.numero_recu || '')}</title><style>body{font:16px Arial,sans-serif;color:#1d3445;max-width:720px;margin:40px auto;padding:24px}h1{color:#12467a}hr{border:0;border-top:2px solid #168b76;margin:24px 0}p{margin:12px 0}.amount{font-size:1.4rem;font-weight:bold}.print{margin-top:24px;padding:12px 18px}</style><h1>Clinique Docteur Touré</h1><h2>Reçu de paiement</h2><hr><p><b>N° reçu :</b> ${escapeHtml(recu.numero_recu || '')}</p><p><b>Facture :</b> ${escapeHtml(facture.reference || '')}</p><p><b>Client :</b> ${escapeHtml(client)}</p><p><b>Date :</b> ${escapeHtml(date)}</p><p><b>Moyen :</b> ${escapeHtml(paiement.mode || '')}</p><p class="amount"><b>Montant reçu :</b> ${escapeHtml(formatAmount(paiement.montant))}</p><p><b>Reste à payer :</b> ${escapeHtml(formatAmount(recu.reste_a_payer))}</p><button class="print" onclick="window.print()">Imprimer / Enregistrer en PDF</button><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250))</script></html>`);
    printWindow.document.close();
  } catch (error) {
    printWindow.close();
    window.alert(error.message || 'Le reçu n’a pas pu être chargé.');
  }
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
      updateInvoiceSummary();
      updatePaymentInvoiceOptions();
    } else if (page === 'paiements') {
      const invoicesResult = await apiRequest('/facturation?limite=100');
      invoices = (invoicesResult.factures || []).map(mapInvoice);
      updatePaymentInvoiceOptions();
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

function updateInvoiceSummary() {
  const total = invoices.reduce((sum, invoice) => sum + invoice.amountValue, 0);
  const balance = invoices.reduce((sum, invoice) => sum + invoice.balanceValue, 0);
  const totalNode = document.querySelector('[data-summary-total]');
  const balanceNode = document.querySelector('[data-summary-balance]');
  const countNode = document.querySelector('[data-summary-count]');
  if (totalNode) totalNode.textContent = formatAmount(total);
  if (balanceNode) balanceNode.textContent = formatAmount(balance);
  if (countNode) countNode.textContent = String(invoices.length);
}

// Actualise un tableau après une recherche sans recharger la page.
function updateFinanceTable(type, records, renderRows, query) {
  const body = document.querySelector(`[data-table-body="${type}"]`);
  const count = document.querySelector(`[data-count="${type}"]`);
  const filtered = filterFinanceRecords(records, query);
  if (body) body.innerHTML = renderRows(filtered) || '<tr><td colspan="6" class="empty-state">Aucun résultat trouvé.</td></tr>';
  if (type === 'invoices') updateInvoiceSummary();
  if (count) count.textContent = filtered.length;
}

// Sélectionne l'écran financier demandé par la navigation.
export function renderFinancePage(user, page) {
  if (page === 'facturation') return renderInvoicesPage(user);
  if (page === 'paiements') return renderPaymentsPage(user);
  return renderBackupsPage(user);
}
