type CsvCell = string | number | null | undefined;

function escapeCsvCell(value: CsvCell): string {
  const text = String(value ?? '');
  const formula = typeof value === 'string' &&
    /^(?:\p{Cc}|[\s\p{Cc}\p{Cf}]*[=+@＝＋＠－-])/u.test(text);
  const cell = formula ? `'${text}` : text;
  return /[",\r\n]/u.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
}

export function buildCsv(rows: readonly (readonly CsvCell[])[]): string {
  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function downloadCsv(csv: string, filename: string): void {
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
