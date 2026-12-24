const FORMULA_TRIGGER_RE = /^[\s\u0000-\u001F]*[=+\-@\t\r\n]|^[\t\r\n]/;

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats a single
 * value safely as an RFC 4180 CSV cell.
 *
 * Defends against:
 * - Leading =, +, -, @
 * - Leading tabs, carriage returns, and line feeds
 * - Whitespace-prefixed formulas (e.g. "  =CMD|...")
 * - Embedded double quotes, commas, and newlines
 */
export function sanitizeCsvValue(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  return FORMULA_TRIGGER_RE.test(str) ? `'${str}` : str;
}

export function formatCsvCell(value) {
  const safe = sanitizeCsvValue(value);
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildCsv(headers, rows) {
  return [headers, ...rows]
    .map((row) => row.map((cell) => formatCsvCell(cell)).join(','))
    .join('\n');
}

export function downloadCsv(filename, headers, rows) {
  const csv = buildCsv(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
