import express from 'express';
import http from 'node:http';
import cors from 'cors';
import { config } from './src/config/index.js';
import { ensurePersistenceInitialized } from './src/data/persistence.js';
import { ensurePineconeIndex } from './src/services/pineconeService.js';
import { ensureResourcesLoaded } from './src/services/knowledgeBaseService.js';
import { attachLiveSignalingServer } from './src/services/liveSignalingService.js';
import { purgeExpiredLiveSessions } from './src/controllers/liveSessionController.js';
import healthRoutes from './src/routes/healthRoutes.js';
import authRoutes from './src/routes/authRoutes.js';
import doubtSolverRoutes from './src/routes/doubtSolverRoutes.js';
import studentRoutes from './src/routes/studentRoutes.js';
import teacherRoutes from './src/routes/teacherRoutes.js';
import adminRoutes from './src/routes/adminRoutes.js';
import liveSessionRoutes from './src/routes/liveSessionRoutes.js';
import { errorHandler } from './src/middleware/errorHandler.js';

const app = express();

function getAllowedOrigins() {
  return String(config.clientOrigin || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesOriginRule(origin, rule) {
  const normalizedOrigin = String(origin || '').trim().replace(/\/+$/, '');
  const normalizedRule = String(rule || '').trim().replace(/\/+$/, '');
  if (!normalizedRule) return false;
  if (normalizedOrigin === normalizedRule) return true;
  if (!normalizedRule.includes('*')) return false;

  const pattern = new RegExp(`^${normalizedRule.split('*').map(escapeRegex).join('[^/]+')}$`, 'i');
  return pattern.test(normalizedOrigin);
}

const PROJECT_VERCEL_PREVIEW_REGEX =
  /^https:\/\/campus-hub(?:-[a-z0-9-]+)*-niladri-santras-projects-[a-z0-9]+\.vercel\.app$/i;
const PROJECT_RENDER_FRONTEND_REGEX =
  /^https:\/\/campushub-ai(?:-[a-z0-9-]+)*\.onrender\.com$/i;

function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalizedOrigin = String(origin).trim().replace(/\/+$/, '');
  if (getAllowedOrigins().some((rule) => matchesOriginRule(normalizedOrigin, rule))) return true;
  if (PROJECT_VERCEL_PREVIEW_REGEX.test(normalizedOrigin)) return true;
  if (PROJECT_RENDER_FRONTEND_REGEX.test(normalizedOrigin)) return true;
  if (process.env.NODE_ENV === 'production') return false;

  try {
    const url = new URL(normalizedOrigin);
    return url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
  } catch {
    return false;
  }
}

app.use(cors({
  origin(origin, callback) {
    callback(null, isAllowedOrigin(origin));
  },
}));
app.use(express.json({ limit: '300kb' }));
app.use((req, res, next) => {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const origin = req.get('origin');
    if (origin && !isAllowedOrigin(origin)) {
      return res.status(403).json({ success: false, message: 'Request origin is not allowed.' });
    }
  }
  return next();
});

app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/doubt-solver', doubtSolverRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/teacher', teacherRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/live-sessions', liveSessionRoutes);

app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.method} ${req.originalUrl} was not found.`,
  });
});

app.use(errorHandler);

export async function initializeBackend() {
  await ensurePersistenceInitialized();
  await ensurePineconeIndex();
  await ensureResourcesLoaded();
}

if (process.env.NODE_ENV !== 'test') {
  ensurePersistenceInitialized()
    .then(() => {
      const httpServer = http.createServer(app);
      attachLiveSignalingServer(httpServer);

      httpServer.listen(config.port, () => {
        console.log(`CampusHub API + Live WebRTC Signaling running on port ${config.port}.`);
      });

      purgeExpiredLiveSessions().catch(() => {});
      setInterval(() => {
        purgeExpiredLiveSessions().catch(() => {});
      }, 30 * 60 * 1000).unref();

      ensurePineconeIndex()
        .then(() => ensureResourcesLoaded())
        .then(() => {
          console.log('Vector knowledge base indexed and ready.');
        })
        .catch((err) => {
          console.warn('Background vector indexing warning:', err.message);
        });
    })
    .catch((err) => {
      console.error('Failed to initialize backend:', err);
      process.exit(1);
    });
}

export default app;
