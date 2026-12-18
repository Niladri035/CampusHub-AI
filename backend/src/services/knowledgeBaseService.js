import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createResourceRecord,
  getAllResourcesSyncReady,
  updateResourceRecord,
} from '../data/persistence.js';
import { createSeedResources } from '../data/seedData.js';
import { ensureResourcesVectorIndexed, indexDocumentVectors } from './pineconeService.js';
import { getKnowledgePdfBuffer, uploadKnowledgePdf } from './s3Service.js';

const UPLOADS_DIR = fileURLToPath(new URL('../../data/uploads', import.meta.url));

let resourcesCache = createSeedResources();
let cacheSynced = false;
let loadingPromise = null;

export async function ensureResourcesLoaded() {
  if (cacheSynced) return resourcesCache;
  if (!loadingPromise) {
    loadingPromise = (async () => {
      try {
        resourcesCache = await getAllResourcesSyncReady();
        cacheSynced = true;
        await ensureResourcesVectorIndexed(resourcesCache);
      } finally {
        loadingPromise = null;
      }
      return resourcesCache;
    })();
  }
  return loadingPromise;
}

function getUploadedPdfPath(pdfFileName) {
  if (!pdfFileName) return null;
  const safeName = path.basename(pdfFileName);
  const fullPath = path.join(UPLOADS_DIR, safeName);
  return fs.existsSync(fullPath) ? fullPath : null;
}

function publicResource(resource) {
  const { content, _id, __v, resourceId, pdfFileName, pdfS3Key, pdfS3Bucket, ...metadata } = resource;
  return {
    ...metadata,
    id: resource.id || resource.resourceId,
    hasPdfFile: Boolean(pdfS3Key || getUploadedPdfPath(pdfFileName)),
    size: `${Math.max(1, Math.ceil(Buffer.byteLength(content || '', 'utf8') / 1024))} KB`,
    indexed: true,
    coverage: 100,
    downloads: resource.downloads || 0,
  };
}

export async function listResources() {
  await ensureResourcesLoaded();
  return resourcesCache.map(publicResource);
}

export async function getResource(id) {
  await ensureResourcesLoaded();
  return resourcesCache.find((resource) => (resource.id || resource.resourceId) === id) || null;
}

export async function createResource({
  title,
  subject = 'General',
  content,
  uploadedBy,
  type = 'TEXT',
  pageCount = null,
  pages = [],
  userId = null,
  pdfBuffer = null,
  originalFileName = null,
}) {
  await ensureResourcesLoaded();
  const id = `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  let pdfFileName = null;
  let pdfS3Key = null;
  let pdfS3Bucket = null;
  if (pdfBuffer && Buffer.isBuffer(pdfBuffer)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    pdfFileName = `${id}.pdf`;
    fs.writeFileSync(path.join(UPLOADS_DIR, pdfFileName), pdfBuffer);

    const s3Upload = await uploadKnowledgePdf({
      resourceId: id,
      buffer: pdfBuffer,
      fileName: originalFileName || pdfFileName,
    }).catch(() => ({ pdfS3Key: null, pdfS3Bucket: null }));
    pdfS3Key = s3Upload.pdfS3Key;
    pdfS3Bucket = s3Upload.pdfS3Bucket;
  }

  const resource = {
    id,
    title: title.trim(),
    subject: subject.trim() || 'General',
    type,
    pages: pageCount || Math.max(1, content.split(/\n\s*\n/).filter(Boolean).length),
    uploadedBy: uploadedBy || 'CampusHub User',
    updatedAt: new Date().toISOString(),
    starred: false,
    downloads: 0,
    content,
    originalFileName: originalFileName || null,
    pdfFileName,
    pdfS3Key,
    pdfS3Bucket,
  };
  await createResourceRecord(resource);
  if (!resourcesCache.some((r) => r.id === resource.id)) {
    resourcesCache.unshift(resource);
  }

  const indexResult = await indexDocumentVectors({
    resourceId: id,
    title: resource.title,
    subject: resource.subject,
    text: content,
    pages,
    userId,
  });

  return {
    ...publicResource(resource),
    chunksIndexed: indexResult.chunksIndexed,
    vectorStore: indexResult.vectorStore,
  };
}

export async function setResourceStarred(id, starred) {
  await ensureResourcesLoaded();
  const resource = resourcesCache.find((r) => (r.id || r.resourceId) === id);
  if (!resource) return null;
  resource.starred = starred;
  await updateResourceRecord(id, { starred });
  return publicResource(resource);
}

export async function markResourceDownloaded(id) {
  await ensureResourcesLoaded();
  const resource = resourcesCache.find((r) => (r.id || r.resourceId) === id);
  if (!resource) return null;
  resource.downloads = (resource.downloads || 0) + 1;
  await updateResourceRecord(id, { downloads: resource.downloads });
  return { ...publicResource(resource), content: resource.content };
}

export async function getResourcePdfFile(id) {
  await ensureResourcesLoaded();
  const resource = resourcesCache.find((r) => (r.id || r.resourceId) === id);
  if (!resource) return null;

  const fileName = resource.originalFileName || `${resource.title}.pdf`;
  const filePath = getUploadedPdfPath(resource.pdfFileName);
  if (filePath) {
    return {
      filePath,
      buffer: null,
      fileName,
      resource: publicResource(resource),
    };
  }

  if (resource.pdfS3Key) {
    const buffer = await getKnowledgePdfBuffer({
      pdfS3Key: resource.pdfS3Key,
      pdfS3Bucket: resource.pdfS3Bucket,
    });
    if (buffer) {
      try {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        const cacheName = resource.pdfFileName ? path.basename(resource.pdfFileName) : `${id}.pdf`;
        fs.writeFileSync(path.join(UPLOADS_DIR, cacheName), buffer);
      } catch {
        // Non-fatal if local cache write fails
      }
      return {
        filePath: null,
        buffer,
        fileName,
        resource: publicResource(resource),
      };
    }
  }

  return null;
}

function tokenize(value) {
  const stopWords = new Set([
    'about', 'and', 'are', 'between', 'can', 'compare', 'could', 'define', 'describe',
    'difference', 'does', 'explain', 'for', 'from', 'give', 'how', 'into', 'its', 'me',
    'not', 'please', 'that', 'the', 'this', 'tell', 'what', 'when', 'where', 'which',
    'who', 'why', 'with', 'would', 'you', 'your',
  ]);
  return value
    .toLowerCase()
    .match(/[a-z0-9]+/g)
    ?.filter((word) => word.length > 2 && !stopWords.has(word)) || [];
}

export function retrieveKnowledgeContext(query, limit = 3, resourceId = null) {
  const aliases = {
    '3nf': ['third', 'normal', 'form'],
    bfs: ['breadth', 'first', 'search'],
    bcnf: ['boyce', 'codd', 'normal', 'form'],
    dfs: ['depth', 'first', 'search'],
    dp: ['dynamic', 'programming'],
  };
  const terms = [...new Set(tokenize(query).flatMap((term) => [term, ...(aliases[term] || [])]))];
  if (terms.length === 0) return { sources: [], confidence: 0 };

  const targetResources = resourceId
    ? resourcesCache.filter((r) => (r.id || r.resourceId) === resourceId)
    : resourcesCache;

  const ranked = targetResources
    .flatMap((resource) =>
      String(resource.content || '').split(/\n\s*\n/).map((snippet, index) => {
        const words = new Set(tokenize(snippet));
        const matches = terms.filter((term) => words.has(term)).length;
        return {
          resource,
          snippet,
          page: index + 1,
          score: matches / terms.length,
        };
      }),
    )
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);

  return {
    sources: ranked.map(({ resource, snippet, page, score }) => ({
      id: `${resource.id || resource.resourceId}-${page}`,
      resourceId: resource.id || resource.resourceId,
      title: resource.title,
      subject: resource.subject,
      page,
      snippet,
      score,
    })),
    confidence: ranked.length ? Math.min(95, Math.round(35 + ranked[0].score * 60)) : 0,
  };
}
