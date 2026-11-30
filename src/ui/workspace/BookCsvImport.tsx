import { useState, type ChangeEvent } from 'react';
import { Download, FileUp } from 'lucide-react';
import { apiFetch } from '../api/http';

type BookPayload = {
  title: string;
  isbn: string | null;
  publisher: string | null;
  publicationYear: number | null;
  description: string | null;
  authors: string[];
  categories: string[];
};
type BookRow = BookPayload & { copies: number };
type ImportRow = { line: number; title: string; book?: BookRow; error?: string };
type CreatedBook = { id: string };

const template = 'title,isbn,publisher,publicationYear,description,authors,categories,copies\n"Introduction to Computing",9780000000001,"Campus Press",2024,"A sample catalogue entry","Ama Mensah; Kofi Owusu","Computer Science; Reference",3\n';
const limits: Record<string, number> = { title: 500, isbn: 20, publisher: 200, description: 10000 };

function parseCsv(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (quoted) {
      if (character === '"' && source[index + 1] === '"') { cell += '"'; index += 1; }
      else if (character === '"') quoted = false;
      else cell += character;
    } else if (character === '"' && cell.length === 0) quoted = true;
    else if (character === ',') { row.push(cell); cell = ''; }
    else if (character === '\n' || character === '\r') {
      if (character === '\r' && source[index + 1] === '\n') index += 1;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += character;
  }
  if (quoted) throw new Error('A quoted field is not closed. Check the CSV file and try again.');
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function csvValue(row: string[], columns: Map<string, number>, column: string) {
  const position = columns.get(column);
  return position === undefined ? '' : (row[position] ?? '').trim();
}

function parseBookRows(source: string): ImportRow[] {
  const parsed = parseCsv(source.replace(/^\uFEFF/, ''));
  if (parsed.length < 2) throw new Error('Add a header and at least one book row to the CSV.');
  const headers = parsed[0].map(value => value.trim().toLowerCase());
  if (!headers.includes('title')) throw new Error('The CSV must include a title column. Download the template for the required column names.');
  const columns = new Map(headers.map((header, index) => [header, index]));
  return parsed.slice(1).flatMap<ImportRow>((values, index) => {
    if (values.every(value => !value.trim())) return [];
    const title = csvValue(values, columns, 'title');
    const isbn = csvValue(values, columns, 'isbn');
    const publisher = csvValue(values, columns, 'publisher');
    const description = csvValue(values, columns, 'description');
    const yearText = csvValue(values, columns, 'publicationyear');
    const copiesText = csvValue(values, columns, 'copies');
    const authors = csvValue(values, columns, 'authors').split(';').map(value => value.trim()).filter(Boolean);
    const categories = csvValue(values, columns, 'categories').split(';').map(value => value.trim()).filter(Boolean);
    const errors: string[] = [];
    if (!title) errors.push('Title is required.');
    Object.entries({ title, isbn, publisher, description }).forEach(([field, value]) => {
      if (value.length > limits[field]) errors.push(`${field} is longer than ${limits[field]} characters.`);
    });
    if (authors.some(author => author.length > 200)) errors.push('Each author must be 200 characters or fewer.');
    if (categories.some(category => category.length > 120)) errors.push('Each category must be 120 characters or fewer.');
    const publicationYear = yearText ? Number(yearText) : null;
    if (yearText && (!Number.isInteger(publicationYear) || publicationYear! < 1400 || publicationYear! > 2200)) errors.push('Publication year must be a whole number from 1400 to 2200.');
    const copies = copiesText ? Number(copiesText) : 1;
    if (!Number.isInteger(copies) || copies < 1 || copies > 100) errors.push('Copies must be a whole number from 1 to 100.');
    const line = index + 2;
    if (errors.length) return [{ line, title: title || `CSV row ${line}`, error: errors.join(' ') }];
    return [{
      line,
      title,
      book: { title, isbn: isbn || null, publisher: publisher || null, publicationYear, description: description || null, authors, categories, copies },
    }];
  });
}

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob(['\uFEFF', template], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'libtrack-books-template.csv';
  anchor.click();
  URL.revokeObjectURL(url);
}

function barcode() {
  return `LT-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
}

export function BookCsvImport({ token, close, onImported }: { token?: string; close: () => void; onImported: () => void }) {
  const [filename, setFilename] = useState('');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; partial: number; failed: number; details: string[] } | null>(null);

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFilename(file.name);
    setRows([]); setResult(null); setParseError(null);
    if (!file.name.toLowerCase().endsWith('.csv')) { setParseError('Choose a .csv file.'); return; }
    if (file.size > 5 * 1024 * 1024) { setParseError('The file is larger than 5 MB. Split it into smaller CSV files and retry.'); return; }
    try {
      const nextRows = parseBookRows(await file.text());
      if (nextRows.length > 1000) { setParseError('Import up to 1,000 book titles at a time. Split this CSV into smaller files.'); return; }
      setRows(nextRows);
    } catch (cause) { setParseError(cause instanceof Error ? cause.message : 'Could not read this CSV file.'); }
  }

  async function importBooks() {
    if (busy) return;
    const validRows = rows.filter((row): row is ImportRow & { book: BookRow } => Boolean(row.book));
    if (!validRows.length) return;
    setBusy(true);
    const details: string[] = [];
    let created = 0;
    let partial = 0;
    let failed = 0;
    const queue = [...validRows];
    async function importRow(row: ImportRow & { book: BookRow }) {
      let createdTitle = false;
      try {
        const { copies, ...book } = row.book;
        const saved = await apiFetch<CreatedBook>('/api/v1/catalog/books', { method: 'POST', body: JSON.stringify(book) }, token);
        createdTitle = true;
        for (let index = 0; index < copies; index += 5) {
          await Promise.all(Array.from({ length: Math.min(5, copies - index) }, () =>
            apiFetch(`/api/v1/catalog/books/${saved.id}/copies`, { method: 'POST', body: JSON.stringify({ barcode: barcode() }) }, token)));
        }
        created += 1;
      } catch (cause) {
        if (createdTitle) partial += 1;
        else failed += 1;
        details.push(`Row ${row.line} (${row.title})${createdTitle ? ' was added, but not all its copies could be created' : ' could not be added'}: ${cause instanceof Error ? cause.message : 'request failed'}`);
      }
    }
    await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => {
      while (queue.length) {
        const row = queue.shift();
        if (row?.book) await importRow(row as ImportRow & { book: BookRow });
      }
    }));
    setResult({ created, partial, failed, details });
    setBusy(false);
    if (created + partial) onImported();
  }

  const validCount = rows.filter(row => row.book).length;
  const invalidRows = rows.filter(row => row.error);
  const copiesTotal = rows.reduce((total, row) => total + (row.book?.copies ?? 0), 0);

  return <div className="workspace-modal-scrim" onMouseDown={event => { if (event.target === event.currentTarget && !busy) close(); }}>
    <section className="workspace-modal workspace-csv-modal" role="dialog" aria-modal="true" aria-labelledby="book-csv-title">
      <header><h2 id="book-csv-title">Import books from CSV</h2><button type="button" onClick={close} aria-label="Close" disabled={busy}>×</button></header>
      {!result ? <>
        <p className="workspace-csv-intro">Upload catalogue titles in one file. Each row can create multiple physical copies with unique barcodes.</p>
        <button type="button" className="workspace-table-action workspace-csv-template" onClick={downloadTemplate}><Download size={15}/> Download CSV template</button>
        <label className="workspace-csv-upload"><FileUp size={20}/><span><strong>{filename || 'Choose a CSV file'}</strong><small>Up to 5 MB and 1,000 titles</small></span><input type="file" accept=".csv,text/csv" onChange={event => void selectFile(event)}/></label>
        {parseError && <p className="workspace-error" role="alert">{parseError}</p>}
        {rows.length > 0 && <>
          <div className="workspace-csv-summary" aria-live="polite"><span><strong>{validCount}</strong> ready</span><span><strong>{invalidRows.length}</strong> with errors</span><span><strong>{copiesTotal}</strong> copies</span></div>
          {invalidRows.length > 0 && <div className="workspace-csv-errors"><strong>Correct these rows, or import the valid rows only:</strong><ul>{invalidRows.slice(0, 8).map(row => <li key={row.line}>Row {row.line}: {row.error}</li>)}</ul>{invalidRows.length > 8 && <small>and {invalidRows.length - 8} more rows with errors</small>}</div>}
          <div className="workspace-csv-columns"><strong>CSV columns</strong><p><code>title</code> is required. Optional fields: <code>isbn</code>, <code>publisher</code>, <code>publicationYear</code>, <code>description</code>, <code>authors</code>, <code>categories</code>, and <code>copies</code>. Separate multiple authors and categories with semicolons.</p></div>
          <button type="button" className="workspace-action workspace-csv-submit" onClick={() => void importBooks()} disabled={!validCount || busy}>{busy ? 'Importing titles and copies…' : `Import ${validCount} valid ${validCount === 1 ? 'title' : 'titles'}`}</button>
        </>}
      </> : <div className="workspace-csv-result" role="status"><strong>Import finished</strong><p>{result.created} fully imported; {result.partial} title(s) added with copy errors; {result.failed} title(s) failed. Copies created by this import received generated barcodes.</p>{result.details.length > 0 && <ul>{result.details.slice(0, 8).map((detail, index) => <li key={index}>{detail}</li>)}</ul>}<button type="button" className="workspace-action" onClick={close}>Done</button></div>}
    </section>
  </div>;
}
