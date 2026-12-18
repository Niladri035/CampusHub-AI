import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    userCode: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    role: { type: String, enum: ['student', 'teacher', 'admin'], default: 'student' },
    status: { type: String, enum: ['active', 'pending', 'suspended'], default: 'active' },
    joinedAt: { type: String, default: '' },
    department: { type: String, default: 'B.Tech CSE · Sem 1' },
    initials: { type: String, default: 'U' },
    color: { type: String, default: 'bg-blue-600' },
    passwordSalt: { type: String, default: '' },
    passwordHash: { type: String, default: '' },
    googleId: { type: String, default: null, index: true },
    avatarUrl: { type: String, default: null },
    streakDays: { type: Number, default: 1 },
    quizzesTaken: { type: Number, default: 0 },
    avgConfidence: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    globalRank: { type: Number, default: 25 },
  },
  { timestamps: true },
);

const sessionSchema = new mongoose.Schema(
  {
    jti: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    email: { type: String, required: true },
    role: { type: String, enum: ['student', 'teacher', 'admin'], required: true },
    revoked: { type: Boolean, default: false, index: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true },
);

const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: String, required: true },
    actorType: { type: String, default: 'system' },
    action: { type: String, required: true },
    resource: { type: String, default: '' },
    category: { type: String, default: 'System' },
    time: { type: String, default: 'Just now' },
    ip: { type: String, default: '—' },
    severity: { type: String, enum: ['info', 'warning', 'success', 'error'], default: 'info' },
  },
  { timestamps: true },
);

const moderationItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    type: { type: String, default: 'document' },
    by: { type: String, default: '' },
    reportedBy: { type: String, default: '' },
    reason: { type: String, default: '' },
    details: { type: String, default: '' },
    severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    reportedAt: { type: String, default: 'Just now' },
    status: { type: String, enum: ['pending', 'approved', 'removed'], default: 'pending' },
  },
  { timestamps: true },
);

const studentWorkspaceSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    weakTopics: { type: Array, default: [] },
    revisionPlan: { type: Array, default: [] },
    bookedSessions: { type: Array, default: [] },
    notifications: { type: Array, default: [] },
    recentActivity: { type: Array, default: [] },
    quizProgress: { type: Object, default: {} },
  },
  { timestamps: true },
);

const quizSchema = new mongoose.Schema(
  {
    quizId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    subject: { type: String, required: true },
    estimatedTime: { type: String, default: '8 min' },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    status: { type: String, default: 'pending' },
    aiGenerated: { type: Boolean, default: false },
    createdBy: { type: String, default: null },
    questions: { type: Array, default: [] },
  },
  { timestamps: true },
);

const studyGroupSchema = new mongoose.Schema(
  {
    groupId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    subject: { type: String, required: true },
    description: { type: String, default: '' },
    members: { type: Number, default: 1 },
    memberIds: { type: [String], default: [] },
    online: { type: Number, default: 1 },
    isPrivate: { type: Boolean, default: false },
    hot: { type: Boolean, default: false },
    tags: { type: [String], default: [] },
    messages: { type: Array, default: [] },
  },
  { timestamps: true },
);

const resourceSchema = new mongoose.Schema(
  {
    resourceId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    subject: { type: String, required: true },
    type: { type: String, default: 'TEXT' },
    pages: { type: Number, default: 1 },
    uploadedBy: { type: String, default: 'CampusHub' },
    updatedAt: { type: String, default: () => new Date().toISOString() },
    starred: { type: Boolean, default: false },
    downloads: { type: Number, default: 0 },
    content: { type: String, required: true },
    originalFileName: { type: String, default: null },
    pdfFileName: { type: String, default: null },
    pdfS3Key: { type: String, default: null },
    pdfS3Bucket: { type: String, default: null },
  },
  { timestamps: true },
);

const liveSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    roomCode: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    subject: { type: String, default: 'General' },
    hostId: { type: String, required: true },
    hostName: { type: String, required: true },
    hostRole: { type: String, default: 'teacher' },
    status: { type: String, enum: ['live', 'ended'], default: 'live' },
    startedAt: { type: String, default: () => new Date().toISOString() },
    endedAt: { type: String, default: null },
    retentionDays: { type: Number, default: 3 },
    expiresAt: { type: Date, required: true, index: true },
    transcript: { type: Array, default: [] },
    chatMessages: { type: Array, default: [] },
    aiSummary: { type: String, default: '' },
    recording: { type: Object, default: null },
  },
  { timestamps: true },
);

const sessionRequestSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true, index: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, required: true },
    studentInitials: { type: String, default: 'ST' },
    studentEmail: { type: String, default: '' },
    teacherId: { type: String, required: true, index: true },
    teacherName: { type: String, required: true },
    teacherEmail: { type: String, default: '' },
    slot: { type: String, required: true },
    topic: { type: String, default: 'Course doubt clearing' },
    status: { type: String, enum: ['Pending', 'Accepted', 'Declined'], default: 'Pending' },
    liveSessionId: { type: String, default: null },
    roomCode: { type: String, default: null },
    bookedAt: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: true },
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const SessionModel = mongoose.models.Session || mongoose.model('Session', sessionSchema);
export const AuditLogModel = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);
export const ModerationItemModel = mongoose.models.ModerationItem || mongoose.model('ModerationItem', moderationItemSchema);
export const StudentWorkspaceModel = mongoose.models.StudentWorkspace || mongoose.model('StudentWorkspace', studentWorkspaceSchema);
export const QuizModel = mongoose.models.Quiz || mongoose.model('Quiz', quizSchema);
export const StudyGroupModel = mongoose.models.StudyGroup || mongoose.model('StudyGroup', studyGroupSchema);
export const ResourceModel = mongoose.models.Resource || mongoose.model('Resource', resourceSchema);
export const LiveSessionModel = mongoose.models.LiveSession || mongoose.model('LiveSession', liveSessionSchema);
export const SessionRequestModel = mongoose.models.SessionRequest || mongoose.model('SessionRequest', sessionRequestSchema);
