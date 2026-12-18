import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDatabase, isMongoConnected } from '../config/db.js';
import {
  AuditLogModel,
  LiveSessionModel,
  ModerationItemModel,
  QuizModel,
  ResourceModel,
  SessionModel,
  SessionRequestModel,
  StudentWorkspaceModel,
  StudyGroupModel,
  UserModel,
} from '../models/index.js';
import {
  createDefaultWorkspace,
  createSeedAuditLogs,
  createSeedModerationItems,
  createSeedQuizzes,
  createSeedResources,
  createSeedStudyGroups,
  createSeedUsers,
} from './seedData.js';

const STORE_FILE = fileURLToPath(new URL('../../data/store.json', import.meta.url));
const USE_DISK_FALLBACK = process.env.NODE_ENV !== 'test';

let initialized = false;
let initPromise = null;

function createInitialMemoryState() {
  return {
    users: createSeedUsers(),
    revokedTokens: {}, // jti -> expiresAtMs
    auditLogs: createSeedAuditLogs(),
    moderationQueue: createSeedModerationItems(),
    quizzes: createSeedQuizzes(),
    studyGroups: createSeedStudyGroups(),
    resources: createSeedResources(),
    workspaces: {}, // userId -> workspace
    liveSessions: [],
    sessionRequests: [],
  };
}

let memoryState = createInitialMemoryState();

function persistMemoryToDisk() {
  if (!USE_DISK_FALLBACK || isMongoConnected()) return;
  try {
    const dir = path.dirname(STORE_FILE);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(STORE_FILE, JSON.stringify(memoryState, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not persist local store file:', err.message);
  }
}

function loadMemoryFromDisk() {
  if (!USE_DISK_FALLBACK) return;
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
      memoryState = {
        ...createInitialMemoryState(),
        ...parsed,
        revokedTokens: parsed.revokedTokens || {},
        workspaces: parsed.workspaces || {},
        liveSessions: parsed.liveSessions || [],
        sessionRequests: parsed.sessionRequests || [],
      };
    } else {
      persistMemoryToDisk();
    }
  } catch (err) {
    console.warn('Could not load local store file, using defaults:', err.message);
  }
}

function mapMongoUser(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    ...obj,
    id: String(obj._id),
  };
}

async function seedMongoIfEmpty() {
  const userCount = await UserModel.countDocuments();
  if (userCount === 0) {
    const seeds = createSeedUsers().map(({ id, ...rest }) => rest);
    await UserModel.insertMany(seeds);
  }

  if ((await AuditLogModel.countDocuments()) === 0) {
    const logs = createSeedAuditLogs().map(({ id, ...rest }) => rest);
    await AuditLogModel.insertMany(logs);
  }

  if ((await ModerationItemModel.countDocuments()) === 0) {
    const items = createSeedModerationItems().map(({ id, ...rest }) => rest);
    await ModerationItemModel.insertMany(items);
  }

  if ((await QuizModel.countDocuments()) === 0) {
    const quizzes = createSeedQuizzes().map(({ id, ...rest }) => ({ quizId: id, ...rest }));
    await QuizModel.insertMany(quizzes);
  }

  if ((await StudyGroupModel.countDocuments()) === 0) {
    const groups = createSeedStudyGroups().map(({ id, ...rest }) => ({ groupId: id, ...rest }));
    await StudyGroupModel.insertMany(groups);
  }

  if ((await ResourceModel.countDocuments()) === 0) {
    const resources = createSeedResources().map(({ id, ...rest }) => ({ resourceId: id, ...rest }));
    await ResourceModel.insertMany(resources);
  }
}

export async function ensurePersistenceInitialized() {
  if (initialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const mongoReady = await connectDatabase();
    if (mongoReady) {
      await seedMongoIfEmpty();
    } else {
      loadMemoryFromDisk();
    }
    initialized = true;
  })();

  return initPromise;
}

// ─── Users ───────────────────────────────────────────────────────────────────

export async function listAllUsers() {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const docs = await UserModel.find().sort({ createdAt: 1 }).lean();
    return docs.map((doc) => ({ ...doc, id: String(doc._id) }));
  }
  return memoryState.users;
}

export async function findUserByIdentifier(identifier) {
  await ensurePersistenceInitialized();
  if (typeof identifier !== 'string') return null;
  const trimmed = identifier.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();

  if (isMongoConnected()) {
    const doc = await UserModel.findOne({
      $or: [
        { email: lower },
        { userCode: new RegExp(`^${trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
      ],
    }).lean();
    return doc ? { ...doc, id: String(doc._id) } : null;
  }

  return (
    memoryState.users.find(
      (u) => u.email.toLowerCase() === lower || (u.userCode && u.userCode.toLowerCase() === lower),
    ) || null
  );
}

export async function findUserById(id) {
  await ensurePersistenceInitialized();
  if (!id) return null;
  const strId = String(id);

  if (isMongoConnected()) {
    let doc = null;
    if (/^[a-f\d]{24}$/i.test(strId)) {
      doc = await UserModel.findById(strId).lean();
    }
    if (!doc) {
      doc = await UserModel.findOne({ userCode: strId }).lean();
    }
    return doc ? { ...doc, id: String(doc._id) } : null;
  }

  return memoryState.users.find((u) => String(u.id) === strId || u.userCode === strId) || null;
}

export async function createPersistedUser(userPayload) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const created = await UserModel.create(userPayload);
    return mapMongoUser(created);
  }

  const nextNum = memoryState.users.length + 1;
  const created = {
    id: String(nextNum),
    ...userPayload,
  };
  memoryState.users.push(created);
  persistMemoryToDisk();
  return created;
}

export async function updatePersistedUser(id, updates) {
  await ensurePersistenceInitialized();
  const strId = String(id);

  if (isMongoConnected()) {
    let doc = null;
    if (/^[a-f\d]{24}$/i.test(strId)) {
      doc = await UserModel.findByIdAndUpdate(strId, { $set: updates }, { new: true }).lean();
    }
    if (!doc) {
      doc = await UserModel.findOneAndUpdate({ userCode: strId }, { $set: updates }, { new: true }).lean();
    }
    return doc ? { ...doc, id: String(doc._id) } : null;
  }

  const user = memoryState.users.find((u) => String(u.id) === strId || u.userCode === strId);
  if (!user) return null;
  Object.assign(user, updates);
  persistMemoryToDisk();
  return user;
}

export async function deletePersistedUser(id) {
  await ensurePersistenceInitialized();
  const strId = String(id);

  if (isMongoConnected()) {
    let doc = null;
    if (/^[a-f\d]{24}$/i.test(strId)) {
      doc = await UserModel.findByIdAndDelete(strId).lean();
    }
    if (!doc) {
      doc = await UserModel.findOneAndDelete({ userCode: strId }).lean();
    }
    return doc ? { ...doc, id: String(doc._id) } : null;
  }

  const idx = memoryState.users.findIndex((u) => String(u.id) === strId || u.userCode === strId);
  if (idx === -1) return null;
  const [deleted] = memoryState.users.splice(idx, 1);
  persistMemoryToDisk();
  return deleted;
}

// ─── Sessions / Revocations ──────────────────────────────────────────────────

export async function registerActiveSession({ jti, userId, email, role, expiresAt }) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    await SessionModel.create({
      jti,
      userId: String(userId),
      email,
      role,
      revoked: false,
      expiresAt: new Date(expiresAt),
    });
  }
}

export async function isTokenRevoked(jti) {
  await ensurePersistenceInitialized();
  if (!jti) return true;

  if (isMongoConnected()) {
    const session = await SessionModel.findOne({ jti }).lean();
    return Boolean(session?.revoked);
  }

  const now = Date.now();
  for (const [key, expMs] of Object.entries(memoryState.revokedTokens)) {
    if (expMs <= now) delete memoryState.revokedTokens[key];
  }
  return Boolean(memoryState.revokedTokens[jti]);
}

export async function revokeTokenJti(jti, expiresAtMs) {
  await ensurePersistenceInitialized();
  if (!jti) return;

  if (isMongoConnected()) {
    await SessionModel.findOneAndUpdate(
      { jti },
      { $set: { revoked: true } },
      { upsert: false },
    );
    const existing = await SessionModel.findOne({ jti }).lean();
    if (!existing) {
      await SessionModel.create({
        jti,
        userId: 'revoked',
        email: 'revoked',
        role: 'student',
        revoked: true,
        expiresAt: new Date(expiresAtMs || Date.now() + 86400000),
      });
    }
    return;
  }

  memoryState.revokedTokens[jti] = expiresAtMs || Date.now() + 86400000;
  persistMemoryToDisk();
}

// ─── Audit Logs & Moderation ─────────────────────────────────────────────────

export async function addAuditLogEntry(entry) {
  await ensurePersistenceInitialized();
  const payload = {
    actor: entry.actor,
    actorType: entry.actorType || 'system',
    action: entry.action,
    resource: entry.resource || '',
    category: entry.category || 'Authentication',
    time: 'Just now',
    ip: entry.ip || '127.0.0.1',
    severity: entry.severity || 'info',
  };

  if (isMongoConnected()) {
    const doc = await AuditLogModel.create(payload);
    return { ...doc.toObject(), id: String(doc._id) };
  }

  const item = { id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...payload };
  memoryState.auditLogs.unshift(item);
  if (memoryState.auditLogs.length > 100) memoryState.auditLogs.length = 100;
  persistMemoryToDisk();
  return item;
}

export async function listAuditLogs(limit = 50) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const docs = await AuditLogModel.find().sort({ createdAt: -1 }).limit(limit).lean();
    return docs.map((d) => ({ ...d, id: String(d._id) }));
  }
  return memoryState.auditLogs.slice(0, limit);
}

export async function listModerationItems() {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const docs = await ModerationItemModel.find({ status: 'pending' }).sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({ ...d, id: String(d._id) }));
  }
  return memoryState.moderationQueue;
}

export async function resolveModerationItem(id, action) {
  await ensurePersistenceInitialized();
  const strId = String(id);
  const nextStatus = action === 'approve' ? 'approved' : 'removed';

  if (isMongoConnected()) {
    let doc = null;
    if (/^[a-f\d]{24}$/i.test(strId)) {
      doc = await ModerationItemModel.findByIdAndUpdate(strId, { $set: { status: nextStatus } }, { new: true }).lean();
    }
    return doc ? { ...doc, id: String(doc._id) } : null;
  }

  const idx = memoryState.moderationQueue.findIndex((item) => String(item.id) === strId);
  if (idx === -1) return null;
  const [resolved] = memoryState.moderationQueue.splice(idx, 1);
  persistMemoryToDisk();
  return resolved;
}

// ─── Student Workspaces (Per-User Persistent State) ──────────────────────────

export async function getStudentWorkspace(user) {
  await ensurePersistenceInitialized();
  const userId = String(user.id);
  const isSeedStudent = user.email === 'aarav.sharma@student.univ.edu';

  if (isMongoConnected()) {
    let doc = await StudentWorkspaceModel.findOne({ userId }).lean();
    if (!doc) {
      const defaults = createDefaultWorkspace(isSeedStudent);
      doc = (await StudentWorkspaceModel.create({ userId, ...defaults })).toObject();
    }
    return doc;
  }

  if (!memoryState.workspaces[userId]) {
    memoryState.workspaces[userId] = createDefaultWorkspace(isSeedStudent);
    persistMemoryToDisk();
  }
  return memoryState.workspaces[userId];
}

export async function saveStudentWorkspace(userId, workspace) {
  await ensurePersistenceInitialized();
  const key = String(userId);
  if (isMongoConnected()) {
    const { _id, __v, createdAt, updatedAt, ...clean } = workspace;
    await StudentWorkspaceModel.findOneAndUpdate(
      { userId: key },
      { $set: clean },
      { upsert: true },
    );
    return;
  }
  memoryState.workspaces[key] = workspace;
  persistMemoryToDisk();
}

// ─── Quizzes ─────────────────────────────────────────────────────────────────

export async function listQuizzes() {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const docs = await QuizModel.find().sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({ ...d, id: d.quizId }));
  }
  return memoryState.quizzes;
}

export async function findQuizById(quizId) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const doc = await QuizModel.findOne({ quizId }).lean();
    return doc ? { ...doc, id: doc.quizId } : null;
  }
  return memoryState.quizzes.find((q) => q.id === quizId) || null;
}

export async function createQuizRecord(quiz) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const { id, ...rest } = quiz;
    await QuizModel.create({ quizId: id, ...rest });
    return quiz;
  }
  memoryState.quizzes.unshift(quiz);
  persistMemoryToDisk();
  return quiz;
}

// ─── Study Groups ────────────────────────────────────────────────────────────

export async function listStudyGroups() {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const docs = await StudyGroupModel.find().sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({ ...d, id: d.groupId }));
  }
  return memoryState.studyGroups;
}

export async function findStudyGroupById(groupId) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const doc = await StudyGroupModel.findOne({ groupId }).lean();
    return doc ? { ...doc, id: doc.groupId } : null;
  }
  return memoryState.studyGroups.find((g) => g.id === groupId) || null;
}

export async function createStudyGroupRecord(group) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const { id, ...rest } = group;
    await StudyGroupModel.create({ groupId: id, ...rest });
    return group;
  }
  memoryState.studyGroups.unshift(group);
  persistMemoryToDisk();
  return group;
}

export async function saveStudyGroupRecord(group) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const { id, _id, __v, createdAt, updatedAt, ...rest } = group;
    await StudyGroupModel.findOneAndUpdate({ groupId: id }, { $set: rest });
    return;
  }
  const idx = memoryState.studyGroups.findIndex((g) => g.id === group.id);
  if (idx !== -1) memoryState.studyGroups[idx] = group;
  persistMemoryToDisk();
}

// ─── Knowledge Base Resources ────────────────────────────────────────────────

export async function getAllResourcesSyncReady() {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const docs = await ResourceModel.find().sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({ ...d, id: d.resourceId }));
  }
  return memoryState.resources;
}

export async function createResourceRecord(resource) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const { id, ...rest } = resource;
    await ResourceModel.create({ resourceId: id, ...rest });
    return resource;
  }
  memoryState.resources.unshift(resource);
  persistMemoryToDisk();
  return resource;
}

export async function updateResourceRecord(id, updates) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const doc = await ResourceModel.findOneAndUpdate(
      { resourceId: id },
      { $set: updates },
      { new: true },
    ).lean();
    return doc ? { ...doc, id: doc.resourceId } : null;
  }
  const item = memoryState.resources.find((r) => r.id === id);
  if (!item) return null;
  Object.assign(item, updates);
  persistMemoryToDisk();
  return item;
}

// ─── Live Video Sessions & S3 Recaps ─────────────────────────────────────────

export async function listLiveSessionRecords() {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const docs = await LiveSessionModel.find().sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({
      ...d,
      id: d.sessionId,
      expiresAt: d.expiresAt instanceof Date ? d.expiresAt.toISOString() : d.expiresAt,
    }));
  }
  return memoryState.liveSessions;
}

export async function findLiveSessionById(idOrCode) {
  await ensurePersistenceInitialized();
  const needle = String(idOrCode || '').trim();
  if (!needle) return null;

  if (isMongoConnected()) {
    const doc = await LiveSessionModel.findOne({
      $or: [{ sessionId: needle }, { roomCode: needle.toUpperCase() }],
    }).lean();
    return doc
      ? {
          ...doc,
          id: doc.sessionId,
          expiresAt: doc.expiresAt instanceof Date ? doc.expiresAt.toISOString() : doc.expiresAt,
        }
      : null;
  }

  return (
    memoryState.liveSessions.find(
      (s) => s.id === needle || s.roomCode.toUpperCase() === needle.toUpperCase(),
    ) || null
  );
}

export async function createLiveSessionRecord(session) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const { id, ...rest } = session;
    await LiveSessionModel.create({
      sessionId: id,
      ...rest,
      expiresAt: new Date(session.expiresAt),
    });
    return session;
  }
  memoryState.liveSessions.unshift(session);
  persistMemoryToDisk();
  return session;
}

export async function saveLiveSessionRecord(session) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const { id, _id, __v, createdAt, updatedAt, ...rest } = session;
    await LiveSessionModel.findOneAndUpdate(
      { sessionId: id },
      {
        $set: {
          ...rest,
          expiresAt: new Date(session.expiresAt),
        },
      },
    );
    return session;
  }
  const idx = memoryState.liveSessions.findIndex((s) => s.id === session.id);
  if (idx !== -1) memoryState.liveSessions[idx] = session;
  persistMemoryToDisk();
  return session;
}

export async function deleteLiveSessionRecord(id) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const doc = await LiveSessionModel.findOneAndDelete({ sessionId: id }).lean();
    return doc ? { ...doc, id: doc.sessionId } : null;
  }
  const idx = memoryState.liveSessions.findIndex((s) => s.id === id);
  if (idx === -1) return null;
  const [deleted] = memoryState.liveSessions.splice(idx, 1);
  persistMemoryToDisk();
  return deleted;
}

// ─── Teacher-Student Session Requests ────────────────────────────────────────

export async function listSessionRequests({ teacherEmail = null, teacherId = null, studentId = null } = {}) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const query = {};
    if (studentId) query.studentId = String(studentId);
    if (teacherEmail || teacherId) {
      query.$or = [
        ...(teacherEmail ? [{ teacherEmail: teacherEmail.toLowerCase() }] : []),
        ...(teacherId ? [{ teacherId: String(teacherId) }] : []),
      ];
    }
    const docs = await SessionRequestModel.find(query).sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({ ...d, id: d.requestId }));
  }

  return memoryState.sessionRequests.filter((req) => {
    if (studentId && String(req.studentId) !== String(studentId)) return false;
    if (teacherEmail || teacherId) {
      const matchEmail = teacherEmail && req.teacherEmail?.toLowerCase() === teacherEmail.toLowerCase();
      const matchId = teacherId && String(req.teacherId) === String(teacherId);
      if (!matchEmail && !matchId) return false;
    }
    return true;
  });
}

export async function findSessionRequestById(id) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const doc = await SessionRequestModel.findOne({ requestId: id }).lean();
    return doc ? { ...doc, id: doc.requestId } : null;
  }
  return memoryState.sessionRequests.find((r) => r.id === id) || null;
}

export async function createSessionRequestRecord(requestObj) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const { id, ...rest } = requestObj;
    await SessionRequestModel.create({ requestId: id, ...rest });
    return requestObj;
  }
  memoryState.sessionRequests.unshift(requestObj);
  persistMemoryToDisk();
  return requestObj;
}

export async function updateSessionRequestRecord(id, updates) {
  await ensurePersistenceInitialized();
  if (isMongoConnected()) {
    const doc = await SessionRequestModel.findOneAndUpdate(
      { requestId: id },
      { $set: updates },
      { new: true },
    ).lean();
    return doc ? { ...doc, id: doc.requestId } : null;
  }
  const item = memoryState.sessionRequests.find((r) => r.id === id);
  if (!item) return null;
  Object.assign(item, updates);
  persistMemoryToDisk();
  return item;
}
