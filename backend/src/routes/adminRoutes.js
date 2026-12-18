import express from 'express';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';
import {
  getAdminOverview,
  getUsers,
  updateUserStatus,
  deleteUser,
  getModeration,
  resolveModeration,
  getReports,
  getAuditLogs,
} from '../controllers/adminController.js';

const router = express.Router();

router.use(authenticate, requireRole('admin'));

router.get('/overview', getAdminOverview);
router.get('/users', getUsers);
router.patch('/users/:id/status', updateUserStatus);
router.delete('/users/:id', deleteUser);
router.get('/moderation', getModeration);
router.post('/moderation/:id/resolve', resolveModeration);
router.get('/reports', getReports);
router.get('/audit-logs', getAuditLogs);

export default router;

