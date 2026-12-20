// Normalise un texte pour effectuer une recherche insensible aux accents et à la casse.
export function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// Retourne les lignes qui contiennent le texte recherché dans au moins une colonne.
export function filterFinanceRecords(records, query) {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return records;

  return records.filter((record) => Object.values(record)
    .some((value) => normalizeSearchText(value).includes(normalizedQuery)));
}

// Prépare un fichier CSV simple pour l'export local des factures.
export function invoicesToCsv(invoices) {
  const header = ['Référence', 'Patient', 'Date', 'Montant', 'Statut'];
  const rows = invoices.map((invoice) => [invoice.reference, invoice.patient, invoice.date, invoice.amount, invoice.status]);
  return [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(';'))
    .join('\n');
}
