import { addMaterielWithApi, getMaterielError, getMateriel, getMaterielEvents, setEtatWithApi } from './materiel-data.js';
import { CATEGORIES, countByEtat, maintenanceStatus } from './materiel-logic.js';
import { todayIso } from '../stocks/stock-logic.js';
import { badgeClass, currentUser, escapeHtml, formatDate, formatDateTime, refresh, registerAction, registerForm, renderIndicators, renderNotice, renderServerError, renderShell } from '../pharmacie/shell.js';

// État de l'écran : formulaire ouvert ou non, message à afficher et valeurs déjà saisies.
const ui = { form: false, message: '', error: '', values: {} };

registerAction('materiel-open-form', () => { ui.form = true; ui.values = {}; refresh(); });
registerAction('materiel-close-form', () => { ui.form = false; ui.values = {}; refresh(); });

// Boutons correspondant aux trois états officiels du cahier des charges.
registerAction('materiel-etat', async (element) => {
  const result = await setEtatWithApi(element.dataset.id, element.dataset.etat, currentUser()?.name || 'Inconnu');
  if (result.ok) ui.message = result.message;
  else ui.error = result.error;
  refresh();
});

registerForm('materiel-ajout', async (form) => {
  ui.values = Object.fromEntries(new FormData(form));
  const result = await addMaterielWithApi(ui.values, currentUser()?.name || 'Inconnu');
  if (result.ok) {
    ui.message = result.message;
    ui.form = false;
    ui.values = {};
  } else {
    ui.error = result.error;
  }
  refresh();
});

// Couleur du badge selon l'état de l'équipement.
const etatBadge = { 'Bon état': 'status-green', 'À réparer': 'status-amber', 'En panne': 'status-red' };

// Actions possibles selon l'état actuel de l'équipement.
function renderActions(item, canManage) {
  if (!canManage) return '<span class="status status-muted">Consultation</span>';
  const button = (etat, label) => `<button class="table-action" type="button" data-pharma-action="materiel-etat" data-id="${item.id}" data-etat="${etat}" title="${label} : ${escapeHtml(item.nom)}">${label}</button>`;
  if (item.etat === 'Bon état') return button('À réparer', 'À réparer') + button('En panne', 'En panne');
  return button('Bon état', 'Remettre en bon état');
}

function renderForm(today) {
  if (!ui.form) return '';
  const values = ui.values;
  const options = CATEGORIES.map((category) => `<option value="${escapeHtml(category)}" ${category === values.categorie ? 'selected' : ''}>${escapeHtml(category)}</option>`).join('');

  return `
    <section class="panel form-panel" aria-labelledby="materiel-form-title">
      <div class="panel-heading"><h2 id="materiel-form-title">Ajouter un équipement</h2></div>
      <form class="module-form" data-pharma-form="materiel-ajout" novalidate>
        <div><label for="materiel-nom">Nom de l’équipement</label><input id="materiel-nom" name="nom" autocomplete="off" value="${escapeHtml(values.nom ?? '')}" /></div>
        <div><label for="materiel-categorie">Catégorie</label><select id="materiel-categorie" name="categorie"><option value="">Choisir une catégorie</option>${options}</select></div>
        <div><label for="materiel-localisation">Localisation</label><input id="materiel-localisation" name="localisation" autocomplete="off" value="${escapeHtml(values.localisation ?? '')}" /></div>
        <div><label for="materiel-maintenance">Prochaine maintenance</label><input id="materiel-maintenance" name="prochaineMaintenance" type="date" min="${today}" value="${escapeHtml(values.prochaineMaintenance ?? '')}" /></div>
        <div class="form-actions"><button class="button button-primary button-fit" type="submit">Enregistrer l’équipement</button><button class="button button-secondary button-fit" type="button" data-pharma-action="materiel-close-form">Annuler</button></div>
      </form>
    </section>`;
}

// Page du matériel médical : état des équipements, maintenance et historique des opérations.
export function renderMaterielPage(user) {
  const today = todayIso();
  const canManage = user?.role === 'Administrateur';
  const items = getMateriel();
  const counts = countByEtat(items);
  const notice = renderServerError(getMaterielError()) + renderNotice(ui);
  const lateCount = items.filter((item) => maintenanceStatus(item, today).code === 'retard').length;

  const rows = items.map((item) => {
    const maintenance = maintenanceStatus(item, today);
    return `<tr data-search="${escapeHtml(`${item.nom} ${item.categorie} ${item.localisation} ${item.etat}`.toLowerCase())}">
      <td><strong>${escapeHtml(item.nom)}</strong><br /><small>${escapeHtml(item.categorie)}</small></td>
      <td>${escapeHtml(item.localisation)}</td>
      <td><span class="status ${etatBadge[item.etat]}">${item.etat}</span></td>
      <td>${formatDate(item.prochaineMaintenance)} <span class="status ${badgeClass[maintenance.code]}">${maintenance.label}</span></td>
      <td><div class="row-actions">${renderActions(item, canManage)}</div></td>
    </tr>`;
  }).join('');

  const events = getMaterielEvents().slice(0, 5);
  const eventRows = events.length
    ? events.map((event) => `<tr><td class="journal-time">${formatDateTime(event.date)}</td><td>${escapeHtml(event.equipement)}</td><td>${escapeHtml(event.action)}</td><td>${escapeHtml(event.utilisateur)}</td></tr>`).join('')
    : `<tr><td class="empty-row" colspan="4">Aucune opération enregistrée pour le moment.</td></tr>`;

  const content = `
    ${notice}
    <section class="page-intro">
      <div><h2>Équipements de la clinique</h2><p>Suivez l’état et la maintenance du matériel médical.</p></div>
      <div class="module-toolbar">${canManage ? '<button class="button button-primary button-fit" type="button" data-pharma-action="materiel-open-form">+ Ajouter un équipement</button>' : '<span class="status status-muted">Consultation seule</span>'}</div>
    </section>
    ${renderForm(today)}
    ${renderIndicators([
      ['Équipements', items.length, 'Au total'],
      ['Bon état', counts['Bon état'], 'Prêts à l’usage'],
      ['À réparer', counts['À réparer'], 'Intervention nécessaire'],
      ['En panne', counts['En panne'], `${lateCount} maintenance(s) en retard`],
    ])}
    <section class="panel table-panel" aria-labelledby="materiel-title">
      <div class="panel-heading"><h2 id="materiel-title">Liste du matériel <span class="count-badge">${items.length}</span></h2><input class="table-search" type="search" placeholder="Rechercher un équipement" aria-label="Rechercher un équipement" data-filter-table="#materiel-table" /></div>
      <div class="table-scroll"><table class="data-table" id="materiel-table"><thead><tr><th>Équipement</th><th>Localisation</th><th>État</th><th>Prochaine maintenance</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>
    </section>
    <section class="panel table-panel" aria-labelledby="events-title" style="margin-top:1.25rem">
      <div class="panel-heading"><h2 id="events-title">Dernières opérations</h2></div>
      <div class="table-scroll"><table class="data-table"><thead><tr><th>Date</th><th>Équipement</th><th>Opération</th><th>Utilisateur</th></tr></thead><tbody>${eventRows}</tbody></table></div>
    </section>`;

  return renderShell(user, { page: 'materiel', eyebrow: 'Pharmacie', title: 'Matériel', content });
}
