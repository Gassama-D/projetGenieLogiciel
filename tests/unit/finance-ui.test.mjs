import test from 'node:test';
import assert from 'node:assert/strict';
import { filterFinanceRecords, invoicesToCsv, normalizeSearchText } from '../../frontend/src/modules/finance/finance-utils.js';

const sampleInvoices = [
  { reference: 'FAC-01', patient: 'Aïssatou Camara', date: '18 juin', amount: '50 000 GNF', status: 'Payée' },
  { reference: 'FAC-02', patient: 'Mamadou Keita', date: '17 juin', amount: '75 000 GNF', status: 'En attente' },
];

test('normalise les accents et la casse pour la recherche', () => {
  assert.equal(normalizeSearchText('  Aïssatou  '), 'aissatou');
});

test('filtre une liste financière sur toutes ses colonnes', () => {
  assert.equal(filterFinanceRecords(sampleInvoices, 'keita').length, 1);
  assert.equal(filterFinanceRecords(sampleInvoices, 'payée').length, 1);
  assert.equal(filterFinanceRecords(sampleInvoices, '').length, 2);
});

test('génère un CSV avec une ligne d’en-tête et les factures', () => {
  const csv = invoicesToCsv(sampleInvoices);
  assert.match(csv, /"Référence";"Patient";"Date";"Montant";"Statut"/);
  assert.match(csv, /FAC-01/);
  assert.match(csv, /Aïssatou Camara/);
});
