import express from 'express';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';
import {
  getTeacherSessionRequests,
  startLiveSessionFromRequest,
  updateTeacherSessionRequestStatus,
} from '../controllers/teacherController.js';

const router = express.Router();

router.use(authenticate, requireRole('teacher'));

router.get('/session-requests', getTeacherSessionRequests);
router.patch('/session-requests/:id', updateTeacherSessionRequestStatus);
router.post('/session-requests/:id/start-live', startLiveSessionFromRequest);

export default router;
