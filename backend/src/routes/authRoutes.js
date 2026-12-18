import express from 'express';
import {
  changePassword,
  getAuthConfig,
  getCurrentUser,
  googleLogin,
  login,
  logout,
  register,
  updateProfile,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/config', getAuthConfig);
router.post('/login', login);
router.post('/register', register);
router.post('/google', googleLogin);
router.post('/logout', logout);
router.get('/me', authenticate, getCurrentUser);
router.patch('/me', authenticate, updateProfile);
router.post('/change-password', authenticate, changePassword);

export default router;
