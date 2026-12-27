import { getInventoryError, getLots, getMovements, products, recordEntryWithApi, recordExitWithApi } from './stock-data.js';
import { NEAR_EXPIRY_DAYS, lotStatus, productStatus, sortLotsByExpiry, todayIso } from './stock-logic.js';
import { badgeClass, currentUser, escapeHtml, formatDate, formatDateTime, refresh, registerAction, registerForm, renderIndicators, renderNotice, renderServerError, renderShell } from '../pharmacie/shell.js';

// État de l'écran : formulaire ouvert, message à afficher et valeurs déjà saisies (conservées après une erreur).
const ui = { form: null, message: '', error: '', values: {} };

registerAction('stocks-open-entree', () => { ui.form = 'entree'; ui.values = {}; refresh(); });
registerAction('stocks-open-sortie', () => { ui.form = 'sortie'; ui.values = {}; refresh(); });
registerAction('stocks-close-form', () => { ui.form = null; ui.values = {}; refresh(); });

registerForm('stocks-entree', async (form) => {
  ui.values = Object.fromEntries(new FormData(form));
  const result = await recordEntryWithApi({ ...ui.values, utilisateur: currentUser()?.name || 'Inconnu' });
  finish(result);
});

registerForm('stocks-sortie', async (form) => {
  ui.values = Object.fromEntries(new FormData(form));
  const result = await recordExitWithApi({ ...ui.values, utilisateur: currentUser()?.name || 'Inconnu' });
  finish(result);
});

// Affiche le résultat : message de réussite (et fermeture du formulaire) ou message d'erreur.
function finish(result) {
  if (result.ok) {
    ui.message = result.message;
    ui.form = null;
    ui.values = {};
  } else {
    ui.error = result.error;
  }
  refresh();
}

// Liste déroulante des produits, avec le produit déjà choisi sélectionné.
function productOptions(selectedId) {
  const placeholder = `<option value="">Choisir un produit</option>`;
  return placeholder + products.map((product) => `<option value="${product.id}" ${String(product.id) === String(selectedId) ? 'selected' : ''}>${escapeHtml(product.nom)}</option>`).join('');
}

function renderForm(today) {
  const values = ui.values;

  if (ui.form === 'entree') {
    return `
      <section class="panel form-panel" aria-labelledby="stock-form-title">
        <div class="panel-heading"><h2 id="stock-form-title">Entrée de stock</h2></div>
        <form class="module-form" data-pharma-form="stocks-entree" novalidate>
          <div><label for="entree-produit">Produit</label><select id="entree-produit" name="produitId">${productOptions(values.produitId)}</select></div>
          <div><label for="entree-lot">Numéro de lot</label><input id="entree-lot" name="numeroLot" autocomplete="off" value="${escapeHtml(values.numeroLot ?? '')}" /></div>
          <div><label for="entree-quantite">Quantité reçue</label><input id="entree-quantite" name="quantite" type="number" min="1" step="1" inputmode="numeric" value="${escapeHtml(values.quantite ?? '')}" /></div>
          <div><label for="entree-peremption">Date de péremption</label><input id="entree-peremption" name="datePeremption" type="date" min="${today}" value="${escapeHtml(values.datePeremption ?? '')}" /></div>
          <div class="form-actions"><button class="button button-primary button-fit" type="submit">Enregistrer l’entrée</button><button class="button button-secondary button-fit" type="button" data-pharma-action="stocks-close-form">Annuler</button></div>
        </form>
      </section>`;
  }

  if (ui.form === 'sortie') {
    return `
      <section class="panel form-panel" aria-labelledby="stock-form-title">
        <div class="panel-heading"><h2 id="stock-form-title">Sortie de stock</h2></div>
        <form class="module-form" data-pharma-form="stocks-sortie" novalidate>
          <div><label for="sortie-produit">Produit</label><select id="sortie-produit" name="produitId">${productOptions(values.produitId)}</select></div>
          <div><label for="sortie-quantite">Quantité</label><input id="sortie-quantite" name="quantite" type="number" min="1" step="1" inputmode="numeric" value="${escapeHtml(values.quantite ?? '')}" /></div>
          <div><label for="sortie-motif">Motif (obligatoire)</label><input id="sortie-motif" name="motif" autocomplete="off" placeholder="Casse, perte, usage interne..." value="${escapeHtml(values.motif ?? '')}" /></div>
          <p class="form-hint">Les lots qui expirent en premier sortent en premier. Les lots périmés ne sont jamais utilisés.</p>
          <div class="form-actions"><button class="button button-primary button-fit" type="submit">Enregistrer la sortie</button><button class="button button-secondary button-fit" type="button" data-pharma-action="stocks-close-form">Annuler</button></div>
        </form>
      </section>`;
  }

  return '';
}

// Page de suivi des lots : indicateurs, tableau des lots triés par péremption et historique des mouvements.
export function renderStocksPage(user) {
  const today = todayIso();
  const canManage = ['Responsable de pharmacie', 'Pharmacie'].includes(user?.role);
  const lots = getLots();
  const notice = renderServerError(getInventoryError()) + renderNotice(ui);

  const statuses = products.map((product) => productStatus(product, lots, today).code);
  const lowCount = statuses.filter((code) => code === 'bas' || code === 'rupture').length;
  const nearCount = lots.filter((lot) => lot.quantite > 0 && lotStatus(lot, today).code === 'proche').length;
  const expiredCount = lots.filter((lot) => lot.quantite > 0 && lotStatus(lot, today).code === 'perime').length;

  const lotRows = sortLotsByExpiry(lots).map((lot) => {
    const product = products.find((item) => item.id === lot.produitId);
    const status = lotStatus(lot, today);
    return `<tr data-search="${escapeHtml(`${product.nom} ${lot.numeroLot}`.toLowerCase())}">
      <td><strong>${escapeHtml(product.nom)}</strong><br /><small>${escapeHtml(product.reference)}</small></td>
      <td class="nowrap">${escapeHtml(lot.numeroLot)}</td>
      <td class="qty">${lot.quantite}</td>
      <td>${formatDate(lot.datePeremption)}</td>
      <td><span class="status ${badgeClass[status.code]}">${status.label}</span></td>
    </tr>`;
  }).join('');

  const movements = getMovements().slice(0, 8);
  const movementRows = movements.length
    ? movements.map((movement) => `<tr>
        <td class="journal-time">${formatDateTime(movement.date)}</td>
        <td><span class="status ${movement.type === 'Entrée' ? 'status-green' : 'status-blue'}">${movement.type}</span></td>
        <td>${escapeHtml(movement.produitNom)}</td>
        <td class="nowrap">${escapeHtml(movement.numeroLot)}</td>
        <td class="qty">${movement.quantite}</td>
        <td>${escapeHtml(movement.motif)}</td>
        <td>${escapeHtml(movement.utilisateur)}</td>
      </tr>`).join('')
    : `<tr><td class="empty-row" colspan="7">Aucun mouvement enregistré pour le moment.</td></tr>`;

  const content = `
    ${notice}
    <section class="page-intro">
      <div><h2>Suivi des lots</h2><p>Entrées, sorties et dates de péremption des produits de la pharmacie.</p></div>
      <div class="module-toolbar">${canManage ? '<button class="button button-primary button-fit" type="button" data-pharma-action="stocks-open-entree">+ Entrée de stock</button><button class="button button-secondary button-fit" type="button" data-pharma-action="stocks-open-sortie">Sortie de stock</button>' : '<span class="status status-muted">Consultation seule</span>'}</div>
    </section>
    ${renderForm(today)}
    ${renderIndicators([
      ['Références suivies', products.length, 'Produits au catalogue'],
      ['Stock bas ou rupture', lowCount, 'Produits à réapprovisionner'],
      [`Péremption sous ${NEAR_EXPIRY_DAYS} jours`, nearCount, 'Lots à utiliser en priorité'],
      ['Lots périmés', expiredCount, 'À retirer du stock'],
    ])}
    <section class="panel table-panel" aria-labelledby="lots-title">
      <div class="panel-heading"><h2 id="lots-title">Lots en stock <span class="count-badge">${lots.length}</span></h2><input class="table-search" type="search" placeholder="Rechercher un produit ou un lot" aria-label="Rechercher un produit ou un lot" data-filter-table="#lots-table" /></div>
      <div class="table-scroll"><table class="data-table" id="lots-table"><thead><tr><th>Produit</th><th>Lot</th><th>Quantité</th><th>Péremption</th><th>État</th></tr></thead><tbody>${lotRows}</tbody></table></div>
    </section>
    <section class="panel table-panel" aria-labelledby="movements-title" style="margin-top:1.25rem">
      <div class="panel-heading"><h2 id="movements-title">Derniers mouvements</h2></div>
      <div class="table-scroll"><table class="data-table"><thead><tr><th>Date</th><th>Type</th><th>Produit</th><th>Lot</th><th>Quantité</th><th>Motif</th><th>Utilisateur</th></tr></thead><tbody>${movementRows}</tbody></table></div>
    </section>`;

  return renderShell(user, { page: 'stocks', eyebrow: 'Pharmacie', title: 'Stocks', content });
}
