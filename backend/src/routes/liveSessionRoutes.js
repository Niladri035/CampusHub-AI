import express from 'express';
import multer from 'multer';
import { authenticate, requireRole } from '../middleware/authMiddleware.js';
import {
  addRoomChatMessage,
  addTranscriptEntry,
  askLiveSessionAiDoubt,
  createLiveSession,
  deleteLiveSession,
  endLiveSession,
  getLiveSession,
  getRecordingPlaybackUrl,
  listLiveSessions,
  streamLocalRecording,
  transcribeLiveAudio,
  uploadLiveRecording,
} from '../controllers/liveSessionController.js';

const router = express.Router();

const uploadVideo = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 150 * 1024 * 1024, // 150 MB recording limit
  },
});

const uploadAudio = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB short speech chunk
  },
});

router.use(authenticate);

router.get('/', listLiveSessions);
router.post('/', requireRole('teacher'), createLiveSession);
router.get('/:id', getLiveSession);
router.delete('/:id', deleteLiveSession);
router.post('/:id/end', requireRole('teacher'), endLiveSession);
router.post('/:id/transcript', addTranscriptEntry);
router.post('/:id/transcribe-audio', uploadAudio.single('audio'), transcribeLiveAudio);
router.post('/:id/chat', addRoomChatMessage);
router.post('/:id/ai-doubt', askLiveSessionAiDoubt);
router.post('/:id/recording', requireRole('teacher'), uploadVideo.single('video'), uploadLiveRecording);
router.get('/:id/recording/url', getRecordingPlaybackUrl);
router.get('/:id/recording/stream', streamLocalRecording);

export default router;
