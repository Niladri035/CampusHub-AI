import { Pinecone } from '@pinecone-database/pinecone';
import { config } from '../config/index.js';
import { chunkDocumentPages } from './pdfService.js';

let pineconeClient = null;
let pineconeIndexHandle = null;
let pineconeIndexPromise = null;
let pineconeReady = false;

// In-memory vector store fallback / mirror so RAG works seamlessly offline or in tests
const localVectorChunks = new Map(); // resourceId -> Array<{ id, values, metadata }>

function getPineconeClient() {
  if (!config.pineconeApiKey) return null;
  if (!pineconeClient) {
    pineconeClient = new Pinecone({ apiKey: config.pineconeApiKey });
  }
  return pineconeClient;
}

export function isPineconeConfigured() {
  return Boolean(config.pineconeApiKey);
}

export function isPineconeConnected() {
  return pineconeReady;
}

/**
 * Ensure the configured Pinecone serverless index exists (creates it automatically if missing).
 */
export async function ensurePineconeIndex() {
  if (!config.pineconeApiKey || process.env.NODE_ENV === 'test') return false;
  if (pineconeReady && pineconeIndexHandle) return true;
  if (pineconeIndexPromise) return pineconeIndexPromise;

  pineconeIndexPromise = (async () => {
    try {
      const pc = getPineconeClient();
      if (!pc) return false;

      if (!config.pineconeHost) {
        const listed = await pc.listIndexes();
        const exists = (listed.indexes || []).some((idx) => idx.name === config.pineconeIndex);
        if (!exists) {
          console.log(`Creating Pinecone index "${config.pineconeIndex}" (${config.embeddingDimension}d, cosine)...`);
          await pc.createIndex({
            name: config.pineconeIndex,
            dimension: config.embeddingDimension,
            metric: 'cosine',
            spec: {
              serverless: {
                cloud: config.pineconeCloud,
                region: config.pineconeRegion,
              },
            },
            waitUntilReady: true,
            suppressConflicts: true,
          });
          console.log(`Pinecone index "${config.pineconeIndex}" is ready.`);
        }
      }

      pineconeIndexHandle = pc.index({
        name: config.pineconeIndex,
        ...(config.pineconeHost ? { host: config.pineconeHost } : {}),
      });
      pineconeReady = true;
      return true;
    } catch (error) {
      pineconeReady = false;
      console.warn(`Pinecone initialization failed (${error.message}). Using local vector store.`);
      return false;
    } finally {
      pineconeIndexPromise = null;
    }
  })();

  return pineconeIndexPromise;
}

async function getPineconeNamespace() {
  if (!config.pineconeApiKey || process.env.NODE_ENV === 'test') return null;
  const ready = await ensurePineconeIndex();
  if (!ready || !pineconeIndexHandle) return null;
  return pineconeIndexHandle.namespace(config.pineconeNamespace);
}

/**
 * Deterministic L2-normalized dense embedding fallback when no embedding API is available.
 */
function buildLocalDenseVector(text, dimension = config.embeddingDimension) {
  const vec = new Float32Array(dimension);
  const tokens = String(text || '')
    .toLowerCase()
    .match(/[a-z0-9]+/g) || [];

  const features = [];
  for (let i = 0; i < tokens.length; i += 1) {
    features.push(tokens[i]);
    if (i + 1 < tokens.length) {
      features.push(`${tokens[i]}_${tokens[i + 1]}`);
    }
  }

  for (const feat of features) {
    let h1 = 2166136261;
    let h2 = 0x811c9dc5;
    for (let i = 0; i < feat.length; i += 1) {
      const code = feat.charCodeAt(i);
      h1 ^= code;
      h1 = Math.imul(h1, 16777619);
      h2 = Math.imul(h2 ^ code, 2654435761);
    }
    const idx = Math.abs(h1) % dimension;
    const sign = (h2 & 1) === 0 ? 1 : -1;
    vec[idx] += sign;
  }

  let normSq = 0;
  for (let i = 0; i < dimension; i += 1) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq) || 1;
  const normalized = new Array(dimension);
  for (let i = 0; i < dimension; i += 1) normalized[i] = vec[i] / norm;
  return normalized;
}

async function embedWithGemini(texts) {
  if (!config.googleApiKey || process.env.NODE_ENV === 'test') return null;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:batchEmbedContents?key=${encodeURIComponent(
      config.googleApiKey,
    )}`;
    const requests = texts.map((text) => ({
      model: 'models/gemini-embedding-001',
      content: { parts: [{ text: String(text || '').slice(0, 8000) }] },
      outputDimensionality: config.embeddingDimension,
    }));

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ requests }),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const embeddings = (payload?.embeddings || []).map((item) => item?.values);
    if (
      embeddings.length !== texts.length ||
      embeddings.some((v) => !Array.isArray(v) || v.length !== config.embeddingDimension)
    ) {
      return null;
    }
    return embeddings;
  } catch {
    return null;
  }
}

async function embedWithOpenAI(texts) {
  if (!config.openaiApiKey || process.env.NODE_ENV === 'test') return null;
  try {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.openaiApiKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(20000),
      body: JSON.stringify({
        model: config.openaiEmbeddingModel,
        input: texts.map((t) => String(t || '').slice(0, 8000)),
        ...(config.embeddingDimension !== 1536 ? { dimensions: config.embeddingDimension } : {}),
      }),
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const vectors = (payload.data || []).map((item) => item.embedding);
    return vectors.length === texts.length ? vectors : null;
  } catch {
    return null;
  }
}

/**
 * Generate dense embeddings via OpenAI, Gemini (`gemini-embedding-001`), or local feature hashing.
 */
export async function embedTexts(texts) {
  if (!Array.isArray(texts) || texts.length === 0) return [];

  const openaiVectors = await embedWithOpenAI(texts);
  if (openaiVectors) return openaiVectors;

  const geminiVectors = await embedWithGemini(texts);
  if (geminiVectors) return geminiVectors;

  return texts.map((text) => buildLocalDenseVector(text));
}

function cosineSimilarity(a, b) {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom ? dot / denom : 0;
}

/**
 * Chunk a document and upsert its vectors into Pinecone (when configured) and the local vector index.
 */
export async function indexDocumentVectors({ resourceId, title, subject, text, pages = [], userId = null }) {
  const chunks = chunkDocumentPages({ pages, fallbackText: text });
  if (chunks.length === 0) {
    return { chunksIndexed: 0, vectorStore: pineconeReady ? 'pinecone' : 'local-vector' };
  }

  const embeddings = await embedTexts(chunks.map((c) => c.text));
  const records = chunks.map((chunk, index) => ({
    id: `${resourceId}#chunk-${index}`,
    values: embeddings[index],
    metadata: {
      resourceId,
      title,
      subject,
      page: chunk.page,
      text: chunk.text.slice(0, 2000),
      ...(userId ? { userId: String(userId) } : {}),
    },
  }));

  localVectorChunks.set(resourceId, records);

  let vectorStore = 'local-vector';
  const ns = await getPineconeNamespace();
  if (ns) {
    try {
      const batchSize = 50;
      for (let i = 0; i < records.length; i += batchSize) {
        await ns.upsert({ records: records.slice(i, i + batchSize) });
      }
      vectorStore = 'pinecone';
    } catch (error) {
      console.warn('Pinecone upsert failed, using local vector store:', error.message);
    }
  }

  return { chunksIndexed: records.length, vectorStore };
}

/**
 * Query Pinecone (when configured) or the local cosine vector store for top matching PDF/note chunks.
 */
export async function queryDocumentVectors({ query, resourceId = null, topK = 5 }) {
  const [queryVector] = await embedTexts([query]);
  if (!queryVector) return { matches: [], vectorStore: 'local-vector' };

  const ns = await getPineconeNamespace();
  if (ns) {
    try {
      const filter = resourceId ? { resourceId: { $eq: resourceId } } : undefined;
      const result = await ns.query({
        vector: queryVector,
        topK,
        includeMetadata: true,
        ...(filter ? { filter } : {}),
      });
      const matches = (result.matches || [])
        .filter((match) => match.metadata?.text)
        .map((match) => ({
          id: match.id,
          resourceId: match.metadata.resourceId,
          title: match.metadata.title || 'Uploaded PDF',
          subject: match.metadata.subject || 'General',
          page: Number(match.metadata.page) || 1,
          snippet: match.metadata.text,
          score: Number(match.score) || 0,
        }));
      if (matches.length > 0) {
        return { matches, vectorStore: 'pinecone' };
      }
    } catch (error) {
      console.warn('Pinecone query failed, falling back to local vector store:', error.message);
    }
  }

  const candidates = resourceId
    ? localVectorChunks.get(resourceId) || []
    : [...localVectorChunks.values()].flat();

  const scored = candidates
    .map((record) => ({
      id: record.id,
      resourceId: record.metadata.resourceId,
      title: record.metadata.title,
      subject: record.metadata.subject,
      page: record.metadata.page,
      snippet: record.metadata.text,
      score: cosineSimilarity(queryVector, record.values),
    }))
    .filter((entry) => entry.score > 0.08)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return { matches: scored, vectorStore: 'local-vector' };
}

export async function ensureResourcesVectorIndexed(resources = []) {
  await Promise.all(
    resources.map(async (res) => {
      const id = res.id || res.resourceId;
      if (id && !localVectorChunks.has(id) && res.content) {
        await indexDocumentVectors({
          resourceId: id,
          title: res.title,
          subject: res.subject,
          text: res.content,
        });
      }
    }),
  );
}
