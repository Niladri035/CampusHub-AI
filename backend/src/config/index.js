import dotenv from 'dotenv';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const envFilePath = fileURLToPath(new URL('../../.env', import.meta.url));
dotenv.config({ path: envFilePath });

const fallbackSecret = crypto.randomBytes(32).toString('hex');

function cleanEnvSecret(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  if (/^your_|^replace_with_/i.test(trimmed)) return '';
  return trimmed;
}

export const config = {
  port: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  openaiApiKey: cleanEnvSecret(process.env.OPENAI_API_KEY),
  openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  googleApiKey: cleanEnvSecret(process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY),
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  cohereApiKey: cleanEnvSecret(process.env.COHERE_API_KEY),
  cohereModel: process.env.COHERE_MODEL || 'command-a-03-2025',
  mistralApiKey: cleanEnvSecret(process.env.MISTRAL_API_KEY),
  mistralModel: process.env.MISTRAL_MODEL || 'mistral-small-latest',
  mongoUri: cleanEnvSecret(process.env.MONGO_URI),
  googleClientId: cleanEnvSecret(process.env.GOOGLE_CLIENT_ID),
  pineconeApiKey: cleanEnvSecret(process.env.PINECONE_API_KEY),
  pineconeIndex: process.env.PINECONE_INDEX || 'campushub-notes',
  pineconeHost: cleanEnvSecret(process.env.PINECONE_HOST),
  pineconeNamespace: process.env.PINECONE_NAMESPACE || 'campushub',
  pineconeCloud: process.env.PINECONE_CLOUD || 'aws',
  pineconeRegion: process.env.PINECONE_REGION || 'us-east-1',
  openaiEmbeddingModel: process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small',
  embeddingDimension: Number(process.env.EMBEDDING_DIMENSION) || 1536,
  tavilyApiKey: cleanEnvSecret(process.env.TAVILY_API_KEY),
  authSecret: cleanEnvSecret(process.env.JWT_SECRET) || cleanEnvSecret(process.env.AUTH_SECRET) || fallbackSecret,
  tokenTtlSeconds: Number(process.env.AUTH_TOKEN_TTL_SECONDS) || 60 * 60 * 24,
  rememberTokenTtlSeconds: Number(process.env.AUTH_REMEMBER_TTL_SECONDS) || 60 * 60 * 24 * 30,
};
