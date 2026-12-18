import express from 'express';
import { getBackendFeatures, getHealthStatus } from '../controllers/healthController.js';

const router = express.Router();

router.get('/health', getHealthStatus);
router.get('/backend/features', getBackendFeatures);

export default router;
