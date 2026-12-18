import { config } from '../config/index.js';
import {
  createLiveSessionRecord,
  findSessionRequestById,
  getStudentWorkspace,
  listSessionRequests,
  saveStudentWorkspace,
  updateSessionRequestRecord,
} from '../data/persistence.js';
import { findUserById } from '../data/usersStore.js';
import { notifyUser } from '../services/liveSignalingService.js';
import { isS3Configured } from '../services/s3Service.js';

const VALID_STATUSES = ['Pending', 'Accepted', 'Declined'];

export const getTeacherSessionRequests = async (req, res, next) => {
  try {
    const requests = await listSessionRequests({
      teacherEmail: req.user.email,
      teacherId: req.user.id,
    });
    return res.json({ success: true, data: requests });
  } catch (error) {
    return next(error);
  }
};

export const updateTeacherSessionRequestStatus = async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be Pending, Accepted, or Declined.',
      });
    }

    const existing = await findSessionRequestById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Session request not found.' });
    }

    const updated = await updateSessionRequestRecord(existing.id, { status });

    const studentUser = await findUserById(existing.studentId);
    if (studentUser) {
      const workspace = await getStudentWorkspace(studentUser);
      workspace.notifications = workspace.notifications || [];
      workspace.notifications.unshift({
        id: `notification-${Date.now()}`,
        type: 'session',
        title: `Session request ${status.toLowerCase()}`,
        message: `${req.user.name} ${status.toLowerCase()} your request for ${existing.topic} (${existing.slot}).`,
        createdAt: new Date().toISOString(),
        read: false,
      });
      await saveStudentWorkspace(studentUser.id, workspace);
    }

    notifyUser(
      { userId: existing.studentId, email: existing.studentEmail },
      { type: 'session-request-updated', request: updated },
    );

    return res.json({ success: true, data: updated });
  } catch (error) {
    return next(error);
  }
};

export const startLiveSessionFromRequest = async (req, res, next) => {
  try {
    const existing = await findSessionRequestById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Session request not found.' });
    }

    const retentionDays = config.recordingRetentionDays;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + retentionDays * 24 * 60 * 60 * 1000);
    const roomCode = `CH-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const liveSession = {
      id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roomCode,
      title: `${existing.topic} — ${existing.studentName}`,
      subject: 'General',
      hostId: String(req.user.id),
      hostName: req.user.name,
      hostRole: req.user.role,
      status: 'live',
      startedAt: now.toISOString(),
      endedAt: null,
      retentionDays,
      expiresAt: expiresAt.toISOString(),
      transcript: [],
      chatMessages: [
        {
          id: `msg-${Date.now()}`,
          senderName: 'CampusHub AI',
          senderRole: 'assistant',
          kind: 'system',
          text: `Live mentoring room **${roomCode}** started for **${existing.studentName}** (${existing.topic}). Recordings retained for **${retentionDays} days** (${isS3Configured() ? 'AWS S3 Bucket' : 'Local Storage'}).`,
          createdAt: now.toISOString(),
        },
      ],
      aiSummary: '',
      recording: null,
    };

    await createLiveSessionRecord(liveSession);
    const updatedRequest = await updateSessionRequestRecord(existing.id, {
      status: 'Accepted',
      liveSessionId: liveSession.id,
      roomCode,
    });

    const studentUser = await findUserById(existing.studentId);
    if (studentUser) {
      const workspace = await getStudentWorkspace(studentUser);
      workspace.notifications = workspace.notifications || [];
      workspace.notifications.unshift({
        id: `notification-${Date.now()}`,
        type: 'session',
        title: 'Teacher started your live session!',
        message: `${req.user.name} started a live video call (${roomCode}) for "${existing.topic}". Join from Live Classes!`,
        createdAt: new Date().toISOString(),
        read: false,
      });
      await saveStudentWorkspace(studentUser.id, workspace);
    }

    notifyUser(
      { userId: existing.studentId, email: existing.studentEmail },
      { type: 'session-request-updated', request: updatedRequest, liveSession },
    );

    return res.status(201).json({
      success: true,
      data: {
        request: updatedRequest,
        liveSession,
      },
    });
  } catch (error) {
    return next(error);
  }
};
