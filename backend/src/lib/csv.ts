import type { Response } from 'express';

export type Cell = string | number | null | undefined;

/**
 * One CSV cell. Quotes when needed, and puts an apostrophe before text starting with = + - @ (or
 * tab/CR) so a spreadsheet shows it as text instead of running it as a formula. Numbers are left
 * as numbers.
 */
export function csvCell(v: Cell): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export const toCsv = (header: string[], rows: Cell[][]): string =>
  [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';

/** Sends a CSV download. The BOM makes Excel read it as UTF-8 (names with ā, ś, ණ…). */
export function sendCsv(res: Response, filename: string, header: string[], rows: Cell[][]) {
  res
    .type('text/csv; charset=utf-8')
    .set('Content-Disposition', `attachment; filename="${filename.replace(/[^\w.-]/g, '-')}"`)
    .set('Cache-Control', 'no-store')
    .send(`\uFEFF${toCsv(header, rows)}`);
}
