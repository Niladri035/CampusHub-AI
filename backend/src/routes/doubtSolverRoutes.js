import express from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/authMiddleware.js';
import { solveDoubt, uploadPdfForDoubtSolver } from '../controllers/doubtSolverController.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB PDF/notes limit
  },
});

router.post('/', authenticate, solveDoubt);
router.post('/upload-pdf', authenticate, upload.single('file'), uploadPdfForDoubtSolver);

export default router;
