import { renderNavigation } from '../../utils/navigation.js';
import { apiRequest } from '../../services/api.js';

let cachedUsers = [];
let eventsBound = false;

function escapeHtml(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

function formatAccountDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' }).format(date).replace(',', ' ·');
}

function renderRows(users) {
  return users.map((item) => {
    const role = item.roles?.join(', ') || '—';
    const status = item.status || 'En attente';
    const action = status === 'Actif'
      ? `<button class="table-action" type="button" data-user-details="${escapeHtml(item.id)}">Détails</button>`
      : `<button class="table-action" type="button" data-activate-user="${escapeHtml(item.id)}">Activer</button>`;
    return `<tr><td data-label="Utilisateur"><div class="person-cell"><span class="avatar avatar-small">${escapeHtml(item.name?.charAt(0) || '?')}</span><div><strong>${escapeHtml(item.name || 'Sans nom')}</strong><small>@${escapeHtml(item.login || '')}</small></div></div></td><td data-label="Rôle">${escapeHtml(role)}</td><td data-label="Statut"><span class="status ${status === 'Actif' ? 'status-green' : 'status-muted'}">${escapeHtml(status)}</span></td><td data-label="Compte créé le"><time class="account-created" datetime="${escapeHtml(item.createdAt || '')}">${escapeHtml(formatAccountDate(item.createdAt))}</time></td><td data-label="Action">${action}</td></tr>`;
  }).join('') || '<tr><td colspan="5" class="empty-state">Aucun utilisateur trouvé.</td></tr>';
}

function refreshRows(query = '') {
  const body = document.querySelector('[data-users-body]');
  if (!body) return;
  const needle = query.trim().toLocaleLowerCase('fr');
  const filtered = cachedUsers.filter((item) => `${item.name} ${item.login} ${(item.roles || []).join(' ')}`.toLocaleLowerCase('fr').includes(needle));
  body.innerHTML = renderRows(filtered);
  document.querySelector('#users-title .count-badge')?.replaceChildren(document.createTextNode(String(filtered.length)));
}

function closeDialog() {
  document.querySelector('[data-user-dialog]')?.remove();
}

function showMessage(message, isError = false) {
  const target = document.querySelector('[data-users-message]');
  if (!target) return;
  target.textContent = message;
  target.className = isError ? 'form-error' : 'form-success';
}

function openCreateDialog() {
  closeDialog();
  const dialog = document.createElement('div');
  dialog.className = 'finance-modal';
  dialog.dataset.userDialog = '';
  dialog.innerHTML = `<div class="finance-modal-card" role="dialog" aria-modal="true" aria-labelledby="user-form-title"><div class="panel-heading"><h2 id="user-form-title">Créer un compte</h2><button class="modal-close" data-user-close type="button" aria-label="Fermer">×</button></div><p class="muted">Le compte sera créé en attente puis activé par l’administrateur.</p><form data-user-form><label for="user-name">Nom complet</label><input id="user-name" name="name" required minlength="2" maxlength="150" autocomplete="name"><label for="user-login">Identifiant</label><input id="user-login" name="login" required minlength="3" maxlength="100" pattern="[A-Za-z0-9._-]+" autocomplete="username"><label for="user-role">Rôle</label><select id="user-role" name="role" required><option value="">Choisir un rôle</option><option>Administrateur</option><option>Directeur général</option><option>Médecin</option><option>Personnel d’accueil</option><option>Responsable de pharmacie</option><option>Personnel financier</option><option>Patient</option></select><div data-admin-patient-fields hidden><label for="user-patient-lastname">Nom du patient</label><input id="user-patient-lastname" name="patient_nom" maxlength="80"><label for="user-patient-firstname">Prénom du patient</label><input id="user-patient-firstname" name="patient_prenom" maxlength="80"><label for="user-patient-birthdate">Date de naissance</label><input id="user-patient-birthdate" name="patient_date_naissance" type="date"><label for="user-patient-sex">Sexe</label><select id="user-patient-sex" name="patient_sexe"><option value="">Non précisé</option><option value="F">Femme</option><option value="M">Homme</option><option value="Autre">Autre</option></select><label for="user-patient-phone">Téléphone</label><input id="user-patient-phone" name="patient_telephone" type="tel"><label for="user-patient-address">Adresse</label><input id="user-patient-address" name="patient_adresse"></div><label for="user-password">Mot de passe initial</label><input id="user-password" name="password" type="password" required minlength="8" autocomplete="new-password"><p class="form-error" data-user-form-error role="alert"></p><button class="button button-primary" type="submit">Créer le compte</button></form></div>`;
  document.body.append(dialog);
  dialog.querySelector('#user-name')?.focus();
}

function showUserDetails(id) {
  const item = cachedUsers.find((user) => String(user.id) === String(id));
  if (!item) return;
  closeDialog();
  const dialog = document.createElement('div');
  dialog.className = 'finance-modal';
  dialog.dataset.userDialog = '';
  dialog.innerHTML = `<div class="finance-modal-card" role="dialog" aria-modal="true" aria-labelledby="user-details-title"><div class="panel-heading"><h2 id="user-details-title">Compte utilisateur</h2><button class="modal-close" data-user-close type="button" aria-label="Fermer">×</button></div><dl class="user-details"><div><dt>Nom</dt><dd>${escapeHtml(item.name)}</dd></div><div><dt>Identifiant</dt><dd>@${escapeHtml(item.login)}</dd></div><div><dt>Rôle</dt><dd>${escapeHtml(item.roles?.join(', ') || '—')}</dd></div><div><dt>Statut</dt><dd>${escapeHtml(item.status || '—')}</dd></div><div><dt>Compte créé</dt><dd>${escapeHtml(formatAccountDate(item.createdAt))}</dd></div></dl><p class="muted">La modification du rôle et du mot de passe n’est pas disponible dans l’API actuelle.</p><button class="button button-secondary" data-user-close type="button">Fermer</button></div>`;
  document.body.append(dialog);
}

async function activateUser(id, button) {
  button.disabled = true;
  try {
    await apiRequest(`/auth/users/${encodeURIComponent(id)}/activate`, { method: 'PATCH' });
    showMessage('Compte activé.');
    await syncUsersFromApi();
  } catch (error) {
    showMessage(error.message || 'Activation impossible.', true);
  } finally {
    button.disabled = false;
  }
}

function bindEvents() {
  if (eventsBound) return;
  eventsBound = true;
  document.addEventListener('click', (event) => {
    if (event.target.closest('[data-open-user-form]')) openCreateDialog();
    if (event.target.closest('[data-user-close]') || (event.target.matches('[data-user-dialog]'))) closeDialog();
    const activate = event.target.closest('[data-activate-user]');
    if (activate) activateUser(activate.dataset.activateUser, activate);
    const details = event.target.closest('[data-user-details]');
    if (details) showUserDetails(details.dataset.userDetails);
  });
  document.addEventListener('change', (event) => {
    if (event.target.matches('#user-role')) {
      const fields = document.querySelector('[data-admin-patient-fields]');
      if (fields) fields.hidden = event.target.value !== 'Patient';
      for (const input of fields?.querySelectorAll('[name="patient_nom"], [name="patient_prenom"]') || []) input.required = event.target.value === 'Patient';
    }
  });
  document.addEventListener('input', (event) => {
    if (event.target.matches('[data-user-search]')) refreshRows(event.target.value);
  });
  document.addEventListener('submit', async (event) => {
    const form = event.target.closest('[data-user-form]');
    if (!form) return;
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    const errorNode = form.querySelector('[data-user-form-error]');
    button.disabled = true;
    errorNode.textContent = '';
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const patient = { nom: data.patient_nom, prenom: data.patient_prenom, date_naissance: data.patient_date_naissance, sexe: data.patient_sexe, telephone: data.patient_telephone, adresse: data.patient_adresse };
      await apiRequest('/auth/users', { method: 'POST', body: JSON.stringify({ name: data.name, login: data.login, password: data.password, role: data.role, patient }) });
      closeDialog();
      showMessage('Compte créé en attente d’activation.');
      await syncUsersFromApi();
    } catch (error) {
      errorNode.textContent = error.message || 'Création du compte impossible.';
    } finally {
      button.disabled = false;
    }
  });
}

export function renderUsersPage(user) {
  bindEvents();
  return `<div class="app-shell"><aside class="sidebar"><div class="brand"><span class="brand-mark">+</span> Clinique</div><nav class="main-nav" aria-label="Navigation principale">${renderNavigation('utilisateurs', user.role)}</nav><button class="nav-link logout-link" data-action="logout">Déconnexion</button></aside><main class="content"><header class="topbar"><div><p class="eyebrow">Administration</p><h1>Utilisateurs</h1></div><div class="user-chip"><span class="avatar">${escapeHtml(user.name.charAt(0))}</span><span>${escapeHtml(user.name)}</span></div></header><section class="page-intro"><div><h2>Comptes et rôles</h2><p>Consultez les comptes et activez les demandes en attente.</p></div><button class="button button-primary button-fit" data-open-user-form type="button">+ Ajouter un utilisateur</button></section><p class="form-success" data-users-message role="status" aria-live="polite"></p><section class="panel table-panel" aria-labelledby="users-title"><div class="panel-heading"><h2 id="users-title">Liste des utilisateurs <span class="count-badge">0</span></h2><input class="table-search" data-user-search type="search" placeholder="Rechercher un utilisateur" aria-label="Rechercher un utilisateur"></div><div class="table-scroll"><table class="data-table"><thead><tr><th>Utilisateur</th><th>Rôle</th><th>Statut</th><th>Compte créé le</th><th>Action</th></tr></thead><tbody data-users-body><tr><td colspan="5" class="empty-state">Chargement des comptes…</td></tr></tbody></table></div></section></main></div>`;
}

export async function syncUsersFromApi() {
  try {
    const result = await apiRequest('/auth/users');
    cachedUsers = result.utilisateurs || [];
    refreshRows(document.querySelector('[data-user-search]')?.value || '');
    return true;
  } catch (error) {
    console.warn('Synchronisation des utilisateurs impossible.', error);
    const body = document.querySelector('[data-users-body]');
    if (body) body.innerHTML = `<tr><td colspan="5" class="empty-state">${escapeHtml(error.message || 'Impossible de charger les comptes.')}</td></tr>`;
    return false;
  }
}
