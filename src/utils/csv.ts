/* --------------------------------------------------------------------------
 * CSV Parser & Serializer (RFC-4180 + OWASP CSV Formula Injection Guard)
 * Extracted from exporters.ts so heavy PDF/DOCX/XLSX exporters stay lazy-loaded.
 * ------------------------------------------------------------------------ */

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;

export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const src = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else {
      if (c === '"') {
        inQuotes = true;
      } else if (c === ',') {
        row.push(field);
        field = '';
      } else if (c === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += c;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function serializeCSV(rows: string[][], neutralizeFormulas = true): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          let s = String(cell ?? '');
          if (neutralizeFormulas && FORMULA_TRIGGER_RE.test(s)) {
            s = `'${s}`;
          }
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(',')
    )
    .join('\n');
}
