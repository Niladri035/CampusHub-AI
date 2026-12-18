import fs from 'node:fs';
import { config } from '../config/index.js';
import {
  createLiveSessionRecord,
  deleteLiveSessionRecord,
  findLiveSessionById,
  listLiveSessionRecords,
  saveLiveSessionRecord,
} from '../data/persistence.js';
import { solveWithMultiAgentRag, summarizeLiveSession } from '../services/multiAgentRagService.js';
import { transcribeAudioWithGemini } from '../services/openAiService.js';
import {
  deleteStoredRecording,
  getRecordingAccess,
  isS3Configured,
  uploadSessionRecording,
} from '../services/s3Service.js';

function sanitizeSessionSummary(session) {
  if (!session) return null;
  const now = Date.now();
  const expMs = new Date(session.expiresAt).getTime();
  return {
    ...session,
    remainingHours: Math.max(0, Math.round((expMs - now) / (1000 * 60 * 60))),
    hasRecording: Boolean(session.recording),
  };
}

export async function purgeExpiredLiveSessions() {
  const all = await listLiveSessionRecords();
  const now = Date.now();
  let purged = 0;

  for (const session of all) {
    const expMs = new Date(session.expiresAt).getTime();
    if (Number.isFinite(expMs) && expMs <= now) {
      if (session.recording) {
        await deleteStoredRecording(session.recording);
      }
      await deleteLiveSessionRecord(session.id);
      purged += 1;
    }
  }
  return purged;
}

export const listLiveSessions = async (req, res, next) => {
  try {
    await purgeExpiredLiveSessions();
    const sessions = await listLiveSessionRecords();
    return res.json({
      success: true,
      data: {
        s3Configured: isS3Configured(),
        s3Bucket: config.awsS3Bucket || null,
        defaultRetentionDays: config.recordingRetentionDays,
        sessions: sessions.map(sanitizeSessionSummary),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const createLiveSession = async (req, res, next) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : 'General';
    const rawDays = Number(req.body?.retentionDays) || config.recordingRetentionDays;
    const retentionDays = Math.min(3, Math.max(2, rawDays));

    if (!title || title.length > 120) {
      return res.status(400).json({
        success: false,
        message: 'Enter a session title between 1 and 120 characters.',
      });
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + retentionDays * 24 * 60 * 60 * 1000);
    const roomCode = `CH-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const session = {
      id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      roomCode,
      title,
      subject: subject || 'General',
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
          text: `Live room **${roomCode}** started. Recordings are retained for **${retentionDays} days** (${isS3Configured() ? 'AWS S3 Bucket' : 'Local Storage'}). Ask doubts anytime in the AI Bot tab!`,
          createdAt: now.toISOString(),
        },
      ],
      aiSummary: '',
      recording: null,
    };

    await createLiveSessionRecord(session);
    return res.status(201).json({
      success: true,
      data: sanitizeSessionSummary(session),
    });
  } catch (error) {
    return next(error);
  }
};

export const getLiveSession = async (req, res, next) => {
  try {
    await purgeExpiredLiveSessions();
    const session = await findLiveSessionById(req.params.id);
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Live session not found or its 2–3 day retention window expired.',
      });
    }
    return res.json({
      success: true,
      data: sanitizeSessionSummary(session),
    });
  } catch (error) {
    return next(error);
  }
};

export const addTranscriptEntry = async (req, res, next) => {
  try {
    const session = await findLiveSessionById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: 'Live session not found.' });

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 1000) {
      return res.status(400).json({ success: false, message: 'Transcript text must be 1–1,000 characters.' });
    }

    const entry = {
      id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      speaker: req.user.name,
      role: req.user.role,
      text,
      timestamp: new Date().toISOString(),
    };
    session.transcript = Array.isArray(session.transcript) ? session.transcript : [];
    session.transcript.push(entry);
    await saveLiveSessionRecord(session);

    return res.status(201).json({ success: true, data: entry });
  } catch (error) {
    return next(error);
  }
};

export const transcribeLiveAudio = async (req, res, next) => {
  try {
    const session = await findLiveSessionById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: 'Live session not found.' });
    if (!req.file) return res.status(400).json({ success: false, message: 'Audio chunk is required.' });

    const text = await transcribeAudioWithGemini({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype || 'audio/webm',
    });

    if (!text) {
      return res.status(200).json({ success: true, data: null });
    }

    const entry = {
      id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      speaker: req.user.name,
      role: req.user.role,
      text,
      timestamp: new Date().toISOString(),
    };
    session.transcript = Array.isArray(session.transcript) ? session.transcript : [];
    session.transcript.push(entry);
    await saveLiveSessionRecord(session);

    return res.status(201).json({ success: true, data: entry });
  } catch (error) {
    return next(error);
  }
};

export const addRoomChatMessage = async (req, res, next) => {
  try {
    const session = await findLiveSessionById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: 'Live session not found.' });

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 1000) {
      return res.status(400).json({ success: false, message: 'Message must be 1–1,000 characters.' });
    }

    const message = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      senderName: req.user.name,
      senderRole: req.user.role,
      kind: 'chat',
      text,
      createdAt: new Date().toISOString(),
    };
    session.chatMessages = Array.isArray(session.chatMessages) ? session.chatMessages : [];
    session.chatMessages.push(message);
    await saveLiveSessionRecord(session);

    return res.status(201).json({ success: true, data: message });
  } catch (error) {
    return next(error);
  }
};

export const askLiveSessionAiDoubt = async (req, res, next) => {
  try {
    const session = await findLiveSessionById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: 'Live session not found.' });

    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const includeWeb = req.body?.includeWeb !== false;
    const resourceId = typeof req.body?.resourceId === 'string' ? req.body.resourceId : null;

    if (!question || question.length > 1500) {
      return res.status(400).json({ success: false, message: 'Question must be 1–1,500 characters.' });
    }

    const transcriptEntries = Array.isArray(session.transcript) ? session.transcript : [];
    const liveContextText = `Active Live Video Class: "${session.title}" (Subject: ${session.subject}, Host: ${session.hostName})`;

    const aiHistory = (session.chatMessages || [])
      .filter((m) => m.kind === 'ai-question' || m.kind === 'ai-answer')
      .slice(-6)
      .map((m) => ({
        role: m.kind === 'ai-question' ? 'user' : 'assistant',
        content: m.text,
      }));

    const result = await solveWithMultiAgentRag({
      question,
      history: aiHistory,
      resourceId,
      includeWeb,
      liveContextText,
      transcriptEntries,
      sessionMeta: {
        title: session.title,
        subject: session.subject,
        hostName: session.hostName,
      },
    });

    const qEntry = {
      id: `msg-q-${Date.now()}`,
      senderName: req.user.name,
      senderRole: req.user.role,
      kind: 'ai-question',
      text: question,
      createdAt: new Date().toISOString(),
    };
    const aEntry = {
      id: `msg-a-${Date.now() + 1}`,
      senderName: 'CampusHub AI Bot',
      senderRole: 'assistant',
      kind: 'ai-answer',
      text: result.answer,
      metadata: result,
      createdAt: new Date().toISOString(),
    };

    session.chatMessages = Array.isArray(session.chatMessages) ? session.chatMessages : [];
    session.chatMessages.push(qEntry, aEntry);
    await saveLiveSessionRecord(session);

    return res.status(200).json({
      success: true,
      data: {
        questionMessage: qEntry,
        answerMessage: aEntry,
        result,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const uploadLiveRecording = async (req, res, next) => {
  try {
    const session = await findLiveSessionById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: 'Live session not found.' });
    if (req.user.role !== 'teacher') {
      return res.status(403).json({ success: false, message: 'Only teachers can upload session recordings.' });
    }
    if (!req.file) return res.status(400).json({ success: false, message: 'Recording video file is required.' });

    const retentionDays = Math.min(
      3,
      Math.max(2, Number(req.body?.retentionDays) || session.retentionDays || config.recordingRetentionDays),
    );
    const durationSec = Math.max(0, Number(req.body?.durationSec) || 0);

    if (session.recording) {
      await deleteStoredRecording(session.recording);
    }

    const stored = await uploadSessionRecording({
      sessionId: session.id,
      buffer: req.file.buffer,
      mimeType: req.file.mimetype || 'video/webm',
      retentionDays,
    });

    session.recording = {
      ...stored,
      durationSec,
    };
    session.retentionDays = retentionDays;
    session.expiresAt = stored.expiresAt;

    if (!session.aiSummary) {
      session.aiSummary = await summarizeLiveSession(session);
    }

    await saveLiveSessionRecord(session);
    return res.status(201).json({
      success: true,
      data: sanitizeSessionSummary(session),
    });
  } catch (error) {
    return next(error);
  }
};

export const getRecordingPlaybackUrl = async (req, res, next) => {
  try {
    await purgeExpiredLiveSessions();
    const session = await findLiveSessionById(req.params.id);
    if (!session || !session.recording) {
      return res.status(404).json({ success: false, message: 'Recording not found or expired.' });
    }

    const access = await getRecordingAccess(session.recording);
    if (!access) {
      return res.status(404).json({ success: false, message: 'Recording file is unavailable.' });
    }

    if (access.type === 's3-url') {
      return res.json({
        success: true,
        data: {
          mode: 's3',
          url: access.url,
          mimeType: access.mimeType,
          expiresAt: session.expiresAt,
        },
      });
    }

    return res.json({
      success: true,
      data: {
        mode: 'local',
        url: `/api/live-sessions/${encodeURIComponent(session.id)}/recording/stream`,
        mimeType: access.mimeType,
        expiresAt: session.expiresAt,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const streamLocalRecording = async (req, res, next) => {
  try {
    const session = await findLiveSessionById(req.params.id);
    if (!session || !session.recording) {
      return res.status(404).json({ success: false, message: 'Recording not found.' });
    }

    const access = await getRecordingAccess(session.recording);
    if (!access) {
      return res.status(404).json({ success: false, message: 'Recording file missing.' });
    }

    if (access.type === 's3-url') {
      return res.redirect(access.url);
    }

    const stat = fs.statSync(access.filePath);
    const total = stat.size;
    const range = req.headers.range;

    if (range) {
      const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
      const start = parseInt(startStr, 10);
      const end = endStr ? parseInt(endStr, 10) : total - 1;
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': access.mimeType,
      });
      return fs.createReadStream(access.filePath, { start, end }).pipe(res);
    }

    res.writeHead(200, {
      'Content-Length': total,
      'Content-Type': access.mimeType,
    });
    return fs.createReadStream(access.filePath).pipe(res);
  } catch (error) {
    return next(error);
  }
};

export const endLiveSession = async (req, res, next) => {
  try {
    const session = await findLiveSessionById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: 'Live session not found.' });
    if (req.user.role !== 'teacher') {
      return res.status(403).json({ success: false, message: 'Only teachers can end a live session.' });
    }

    session.status = 'ended';
    session.endedAt = new Date().toISOString();
    session.aiSummary = await summarizeLiveSession(session);
    await saveLiveSessionRecord(session);

    return res.json({
      success: true,
      data: sanitizeSessionSummary(session),
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteLiveSession = async (req, res, next) => {
  try {
    const session = await findLiveSessionById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: 'Live session not found.' });

    if (String(session.hostId) !== String(req.user.id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only the session host or an admin can delete this session.' });
    }

    if (session.recording) {
      await deleteStoredRecording(session.recording);
    }
    await deleteLiveSessionRecord(session.id);

    return res.json({ success: true, message: 'Live session and recording deleted.' });
  } catch (error) {
    return next(error);
  }
};
