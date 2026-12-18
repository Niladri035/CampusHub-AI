import { PDFParse } from 'pdf-parse';

function cleanPageText(raw) {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n--\s*\d+\s+of\s+\d+\s*--\s*$/gm, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extract plain text and per-page segments from a PDF buffer using pdf-parse v2.
 */
export async function extractPdfContent(buffer) {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const pages = Array.isArray(result.pages)
      ? result.pages
          .map((page, index) => ({
            pageNumber: Number(page.num) || index + 1,
            text: cleanPageText(page.text),
          }))
          .filter((page) => page.text.length > 0)
      : [];

    const fullText = pages.length
      ? pages.map((page) => page.text).join('\n\n')
      : cleanPageText(result.text);

    return {
      text: fullText,
      pageCount: Number(result.total) || pages.length || 1,
      pages,
    };
  } finally {
    await parser.destroy().catch(() => {});
  }
}

/**
 * Split extracted pages (or plain text) into overlapping chunks for vector RAG.
 */
export function chunkDocumentPages({ pages = [], fallbackText = '', chunkSize = 850, overlap = 150 }) {
  const normalizedPages =
    pages.length > 0
      ? pages
      : String(fallbackText || '')
          .split(/\n\s*\n/)
          .map((block) => block.trim())
          .filter(Boolean)
          .map((text, index) => ({ pageNumber: index + 1, text }));

  const chunks = [];

  for (const page of normalizedPages) {
    const text = String(page.text || '').trim();
    if (!text) continue;

    if (text.length <= chunkSize) {
      chunks.push({ page: page.pageNumber, text });
      continue;
    }

    let start = 0;
    while (start < text.length) {
      let end = Math.min(text.length, start + chunkSize);
      if (end < text.length) {
        const lastSpace = text.lastIndexOf(' ', end);
        if (lastSpace > start + Math.floor(chunkSize * 0.5)) {
          end = lastSpace;
        }
      }
      const slice = text.slice(start, end).trim();
      if (slice) {
        chunks.push({ page: page.pageNumber, text: slice });
      }
      if (end >= text.length) break;
      start = Math.max(start + 1, end - overlap);
    }
  }

  return chunks;
}
