/**
 * Opens a filed dispensation document, either in a new tab or as a saved copy
 * under its own name. Both work straight off the file the teacher picked, so no
 * server is needed.
 *
 * @param file - The filed document, absent until one has been uploaded.
 * @param mode - Whether to show the document or save a copy of it.
 * @returns Nothing when no document is filed.
 */
export function openDispensationDocument(file: File | null, mode: 'download' | 'preview'): void {
  if (!file) {
    return;
  }

  const url = URL.createObjectURL(file);

  if (mode === 'download') {
    const link = document.createElement('a');
    link.href = url;
    link.download = file.name;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }

  // shortcut: the opened tab needs the URL to outlive this call, so it is not revoked
  window.open(url, '_blank', 'noopener');
}

/**
 * Build an object URL for a stored letter document received as base64.
 *
 * @param file - MIME type and base64 content from the letters endpoint.
 * @returns Object URL the preview overlay can render until revoked.
 */
export function storedLetterObjectUrl(file: {
  mime_type: string;
  content: string;
}): string {
  const binary = atob(file.content);
  const bytes = Uint8Array.from(binary, (char) => char.codePointAt(0) ?? 0);
  return URL.createObjectURL(new Blob([bytes], { type: file.mime_type }));
}

/**
 * Save a stored letter document under its original filename.
 *
 * @param file - Filename, MIME type, and base64 content from the letters endpoint.
 */
export function downloadStoredLetterDocument(file: {
  filename: string;
  mime_type: string;
  content: string;
}): void {
  const url = storedLetterObjectUrl(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.filename;
  link.click();
  URL.revokeObjectURL(url);
}
