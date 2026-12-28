import { getInventoryError, getLots, products, recordExitWithApi } from '../stocks/stock-data.js';
import { apiMode } from '../stocks/mode-api.js';
import { chargerOrdonnancesADelivrer, delivrerOrdonnanceApi } from './delivrance-api.js';
import { availableQuantity, productStatus, todayIso } from '../stocks/stock-logic.js';
import { badgeClass, currentUser, escapeHtml, refresh, registerAction, registerForm, renderIndicators, renderNotice, renderServerError, renderShell } from './shell.js';

// Seuls les médicaments sont délivrés aux patients ; les consommables sortent depuis la page Stocks.
// La liste est recalculée après chaque synchronisation API du catalogue.
function estConsommable(product) {
  return String(product.categorie ?? '').trim().toLowerCase() === 'consommable';
}

function medicines() {
  return products.filter((product) => !estConsommable(product));
}

// État de l'écran : formulaire de délivrance ouvert ou non, message à afficher et valeurs déjà saisies.
const ui = { form: false, message: '', error: '', values: {}, ordonnances: [], chargement: false };

// Mode API : la délivrance passe par une ordonnance. On charge celles qui ne sont pas encore délivrées.
async function ouvrirDelivranceOrdonnance() {
  ui.form = true;
  ui.values = {};
  ui.ordonnances = [];
  ui.chargement = true;
  refresh();
  const resultat = await chargerOrdonnancesADelivrer();
  ui.chargement = false;
  if (resultat.ok) ui.ordonnances = resultat.ordonnances;
  else ui.error = resultat.error;
  refresh();
}

registerAction('pharmacie-open-delivrance', (element) => {
  if (apiMode()) { ouvrirDelivranceOrdonnance(); return; }
  ui.form = true;
  ui.values = { produitId: element.dataset.productId ?? '' };
  refresh();
});

registerAction('pharmacie-close-form', () => {
  ui.form = false;
  ui.values = {};
  refresh();
});

// La délivrance est une sortie de stock : la règle « péremption la plus proche d'abord » s'applique.
registerForm('pharmacie-delivrance-ordonnance', async (form) => {
  ui.values = Object.fromEntries(new FormData(form));
  if (!ui.values.ordonnanceId) {
    ui.error = 'Choisissez l’ordonnance à délivrer.';
    refresh();
    return;
  }
  const result = await delivrerOrdonnanceApi(ui.values.ordonnanceId);
  if (result.ok) {
    ui.message = result.message;
    ui.form = false;
    ui.values = {};
    ui.ordonnances = [];
  } else {
    ui.error = result.error;
  }
  refresh();
});

registerForm('pharmacie-delivrance', async (form) => {
  ui.values = Object.fromEntries(new FormData(form));
  const reference = String(ui.values.reference ?? '').trim();
  if (!reference) {
    ui.error = 'Indiquez le numéro d’ordonnance ou le nom du patient.';
    refresh();
    return;
  }

  if (reference.length > 60) {
    ui.error = 'Le numéro d’ordonnance ou le nom est trop long (60 caractères au plus).';
    refresh();
    return;
  }

  const result = await recordExitWithApi({ produitId: ui.values.produitId, quantite: ui.values.quantite, motif: `Délivrance : ${reference}`, utilisateur: currentUser()?.name || 'Inconnu' });
  if (result.ok) {
    ui.message = result.message;
    ui.form = false;
    ui.values = {};
  } else {
    ui.error = result.error;
  }
  refresh();
});

function renderFormOrdonnance() {
  const options = ui.ordonnances.map((ordonnance) => {
    const lignes = ordonnance.lignes.map((ligne) => `${ligne.quantite} × ${ligne.designation}`).join(', ');
    return `<option value="${ordonnance.id}" ${String(ordonnance.id) === String(ui.values.ordonnanceId) ? 'selected' : ''}>ORD-${ordonnance.id} — ${escapeHtml(ordonnance.patient)} — ${escapeHtml(lignes)}</option>`;
  }).join('');
  const hint = ui.chargement
    ? 'Chargement des ordonnances…'
    : ui.ordonnances.length === 0
      ? 'Aucune ordonnance en attente de délivrance.'
      : 'Toutes les lignes de l’ordonnance sont délivrées ensemble : si un produit manque, rien n’est retiré du stock. Les lots qui expirent en premier sortent en premier.';
  return `
    <section class="panel form-panel" aria-labelledby="delivrance-title">
      <div class="panel-heading"><h2 id="delivrance-title">Délivrer une ordonnance</h2></div>
      <form class="module-form" data-pharma-form="pharmacie-delivrance-ordonnance" novalidate>
        <div><label for="delivrance-ordonnance">Ordonnance (patient)</label><select id="delivrance-ordonnance" name="ordonnanceId"><option value="">Choisir une ordonnance</option>${options}</select></div>
        <p class="form-hint">${hint}</p>
        <div class="form-actions"><button class="button button-primary button-fit" type="submit">Valider la délivrance</button><button class="button button-secondary button-fit" type="button" data-pharma-action="pharmacie-close-form">Annuler</button></div>
      </form>
    </section>`;
}

function renderForm() {
  if (!ui.form) return '';
  if (apiMode()) return renderFormOrdonnance();
  const values = ui.values;
  const options = medicines().map((product) => `<option value="${product.id}" ${String(product.id) === String(values.produitId) ? 'selected' : ''}>${escapeHtml(product.nom)}</option>`).join('');

  return `
    <section class="panel form-panel" aria-labelledby="delivrance-title">
      <div class="panel-heading"><h2 id="delivrance-title">Délivrer un médicament</h2></div>
      <form class="module-form" data-pharma-form="pharmacie-delivrance" novalidate>
        <div><label for="delivrance-produit">Produit</label><select id="delivrance-produit" name="produitId"><option value="">Choisir un produit</option>${options}</select></div>
        <div><label for="delivrance-quantite">Quantité</label><input id="delivrance-quantite" name="quantite" type="number" min="1" step="1" inputmode="numeric" value="${escapeHtml(values.quantite ?? '')}" /></div>
        <div><label for="delivrance-reference">Ordonnance ou patient</label><input id="delivrance-reference" name="reference" autocomplete="off" placeholder="N° d’ordonnance ou nom" value="${escapeHtml(values.reference ?? '')}" /></div>
        <p class="form-hint">Le stock est mis à jour automatiquement. Les lots qui expirent en premier sont délivrés en premier.</p>
        <div class="form-actions"><button class="button button-primary button-fit" type="submit">Valider la délivrance</button><button class="button button-secondary button-fit" type="button" data-pharma-action="pharmacie-close-form">Annuler</button></div>
      </form>
    </section>`;
}

// Page pharmacie : catalogue des produits avec leur disponibilité et délivrance des médicaments.
export function renderPharmaciePage(user) {
  const today = todayIso();
  const canDeliver = ['Responsable de pharmacie', 'Pharmacie'].includes(user?.role);
  const lots = getLots();
  const notice = renderServerError(getInventoryError()) + renderNotice(ui);
  const statuses = products.map((product) => productStatus(product, lots, today).code);

  const rows = products.map((product) => {
    const available = availableQuantity(product.id, lots, today);
    const status = productStatus(product, lots, today);
    return `<tr data-search="${escapeHtml(`${product.nom} ${product.reference} ${product.categorie}`.toLowerCase())}">
      <td>${escapeHtml(product.reference)}</td>
      <td><strong>${escapeHtml(product.nom)}</strong></td>
      <td>${escapeHtml(product.categorie)}</td>
      <td class="qty">${available}</td>
      <td>${product.seuilAlerte}</td>
      <td><span class="status ${badgeClass[status.code]}">${status.label}</span></td>
      <td>${estConsommable(product) ? '<small>Sortie via Stocks</small>' : !canDeliver ? '<small>Consultation seule</small>' : apiMode() ? '<small>Via une ordonnance</small>' : available > 0 ? `<button class="table-action" type="button" data-pharma-action="pharmacie-open-delivrance" data-product-id="${product.id}" title="Délivrer ${escapeHtml(product.nom)}">Délivrer</button>` : '<small>Indisponible</small>'}</td>
    </tr>`;
  }).join('');

  const content = `
    ${notice}
    <section class="page-intro">
      <div><h2>Catalogue et délivrance</h2><p>Consultez la disponibilité des produits et délivrez les médicaments prescrits.</p></div>
      <div class="module-toolbar">${canDeliver ? `<button class="button button-primary button-fit" type="button" data-pharma-action="pharmacie-open-delivrance">${apiMode() ? 'Délivrer une ordonnance' : 'Délivrer un médicament'}</button>` : '<span class="status status-muted">Consultation seule</span>'}</div>
    </section>
    ${renderForm()}
    ${renderIndicators([
      ['Références', products.length, 'Au catalogue'],
      ['Disponibles', statuses.filter((code) => code === 'ok' || code === 'proche').length, 'Au-dessus du seuil'],
      ['Stock bas', statuses.filter((code) => code === 'bas').length, 'Sous le seuil d’alerte'],
      ['Ruptures', statuses.filter((code) => code === 'rupture').length, 'Aucune unité utilisable'],
    ])}
    <section class="panel table-panel" aria-labelledby="catalogue-title">
      <div class="panel-heading"><h2 id="catalogue-title">Catalogue <span class="count-badge">${products.length}</span></h2><input class="table-search" type="search" placeholder="Rechercher un produit" aria-label="Rechercher un produit" data-filter-table="#catalogue-table" /></div>
      <div class="table-scroll"><table class="data-table" id="catalogue-table"><thead><tr><th>Référence</th><th>Produit</th><th>Catégorie</th><th>Disponible</th><th>Seuil</th><th>État</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table></div>
    </section>`;

  return renderShell(user, { page: 'pharmacie', eyebrow: 'Pharmacie', title: 'Pharmacie et stocks', content });
}
