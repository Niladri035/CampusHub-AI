import { getDbStatus } from '../config/db.js';
import { config } from '../config/index.js';
import { isLlmConfigured } from '../services/openAiService.js';
import { isPineconeConfigured, isPineconeConnected } from '../services/pineconeService.js';
import { isS3Configured } from '../services/s3Service.js';

export const getHealthStatus = (req, res) => {
  const db = getDbStatus();
  res.status(200).json({
    status: 'ok',
    service: 'CampusHub AI Backend API',
    database: db.mode,
    databaseConnected: db.connected,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
};

export const getBackendFeatures = (req, res) => {
  const db = getDbStatus();
  res.status(200).json({
    success: true,
    data: {
      service: 'CampusHub AI Backend',
      status: 'operating',
      port: Number(process.env.PORT) || 5000,
      database: db.mode,
      databaseConnected: db.connected,
      jwtConfigured: Boolean(process.env.JWT_SECRET || process.env.AUTH_SECRET),
      googleAuthConfigured: Boolean(config.googleClientId),
      pineconeConfigured: isPineconeConfigured(),
      pineconeConnected: isPineconeConnected(),
      s3Configured: isS3Configured(),
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      openAiConfigured: isLlmConfigured(),
      features: [
        { name: 'Authentication (JWT & Logout)', status: 'active', endpoint: '/api/auth' },
        { name: 'Student dashboard', status: 'active', endpoint: '/api/student/dashboard' },
        { name: 'AI quizzes', status: 'active', endpoint: '/api/student/quizzes' },
        { name: 'AI doubt solver (Multi-Agent RAG)', status: 'active', endpoint: '/api/doubt-solver' },
        { name: 'Live video classes & S3 recap', status: 'active', endpoint: '/api/live-sessions' },
        { name: 'Teachers and sessions', status: 'active', endpoint: '/api/student/teachers' },
        { name: 'Study groups', status: 'active', endpoint: '/api/student/study-groups' },
        { name: 'Knowledge base', status: 'active', endpoint: '/api/student/resources' },
        { name: 'Notifications', status: 'active', endpoint: '/api/student/notifications' },
        { name: 'Admin management', status: 'active', endpoint: '/api/admin' },
      ],
    },
  });
};
