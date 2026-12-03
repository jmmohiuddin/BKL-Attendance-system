/**
 * Minimal RFC 4180 CSV reader for the mechanically converted REG-002 sheets (quoted fields, doubled
 * quotes, embedded commas and newlines). The first line of each converted file is an HTML comment
 * naming the source; it is skipped.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"' && field === '') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}

/** Rows as objects keyed by the header line; a leading `<!-- … -->` comment line is skipped. */
export function parseCsvObjects(text: string): Array<Record<string, string>> {
  const body = text.replace(/^﻿/, '').replace(/^<!--[^\n]*-->\r?\n/, '');
  const [header, ...rows] = parseCsv(body);
  if (!header) return [];
  return rows.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

/** "FR-018, BR-ATT-005" -> ['FR-018', 'BR-ATT-005'] ('-' and blanks dropped). */
export function splitIds(cell: string | undefined): string[] {
  return (cell ?? '')
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter((s) => s && s !== '-');
}
