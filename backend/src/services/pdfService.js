import { PDFParse } from 'pdf-parse';
import { extractTextFromPdfWithGemini } from './openAiService.js';

function cleanPageText(raw) {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n--\s*\d+\s+of\s+\d+\s*--\s*$/gm, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitGeminiOcrPages(ocrText) {
  const cleaned = cleanPageText(ocrText);
  if (!cleaned) return [];

  const sections = cleaned.split(/^---\s*PAGE\s+(\d+)\s*---\s*$/im);
  if (sections.length <= 1) {
    return [{ pageNumber: 1, text: cleaned }];
  }

  const pages = [];
  const intro = cleanPageText(sections[0]);
  if (intro) {
    pages.push({ pageNumber: 1, text: intro });
  }

  for (let i = 1; i < sections.length; i += 2) {
    const pageNumber = Number(sections[i]) || pages.length + 1;
    const text = cleanPageText(sections[i + 1]);
    if (text) {
      pages.push({ pageNumber, text });
    }
  }

  return pages.length ? pages : [{ pageNumber: 1, text: cleaned }];
}

/**
 * Extract plain text and per-page segments from a PDF buffer using pdf-parse v2,
 * falling back to Gemini multimodal OCR for scanned/image-based PDFs.
 */
export async function extractPdfContent(buffer) {
  const parser = new PDFParse({ data: buffer });
  let fullText = '';
  let pageCount = 1;
  let pages = [];

  try {
    const result = await parser.getText();
    pages = Array.isArray(result.pages)
      ? result.pages
          .map((page, index) => ({
            pageNumber: Number(page.num) || index + 1,
            text: cleanPageText(page.text),
          }))
          .filter((page) => page.text.length > 0)
      : [];

    fullText = pages.length
      ? pages.map((page) => page.text).join('\n\n')
      : cleanPageText(result.text);
    pageCount = Number(result.total) || pages.length || 1;
  } catch {
    fullText = '';
    pages = [];
  } finally {
    await parser.destroy().catch(() => {});
  }

  if (!fullText || fullText.length < 20) {
    const ocrText = await extractTextFromPdfWithGemini(buffer);
    if (ocrText) {
      const ocrPages = splitGeminiOcrPages(ocrText);
      return {
        text: ocrPages.map((page) => page.text).join('\n\n'),
        pageCount: Math.max(pageCount, ocrPages.length, 1),
        pages: ocrPages,
        ocrUsed: true,
      };
    }
  }

  return {
    text: fullText,
    pageCount,
    pages,
    ocrUsed: false,
  };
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
