import {
  addAuditLogEntry,
  createPersistedUser,
  deletePersistedUser,
  findUserById,
  findUserByIdentifier,
  listAllUsers,
  updatePersistedUser,
} from './persistence.js';
import { hashPassword, verifyPassword } from './seedData.js';

export {
  addAuditLogEntry,
  deletePersistedUser,
  findUserById,
  findUserByIdentifier,
  hashPassword,
  listAllUsers,
  updatePersistedUser,
  verifyPassword,
};

const avatarColors = [
  'bg-blue-600',
  'bg-emerald-600',
  'bg-violet-600',
  'bg-teal-600',
  'bg-indigo-600',
  'bg-orange-600',
];

export function computeInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, passwordSalt, __v, _id, ...publicFields } = user;
  return {
    ...publicFields,
    id: String(user.id || _id),
  };
}

function formatJoinedDate() {
  return new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export async function createUser({ name, email, password, role = 'student', department = '' }) {
  const existingUsers = await listAllUsers();
  const nextNum = existingUsers.length + 1;
  const prefix = role === 'teacher' ? 'FAC' : role === 'admin' ? 'ADM' : 'STU';
  const suffix = String(1000 + nextNum + Math.floor(Math.random() * 900)).slice(-4);
  const { salt, hash } = hashPassword(password);

  return createPersistedUser({
    userCode: `${prefix}-2026-${suffix}-${Date.now().toString(36).slice(-3).toUpperCase()}`,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role,
    status: 'active',
    joinedAt: formatJoinedDate(),
    department:
      department.trim() ||
      (role === 'teacher' ? 'Faculty Member' : 'B.Tech CSE · Sem 1'),
    initials: computeInitials(name),
    color: avatarColors[nextNum % avatarColors.length],
    passwordSalt: salt,
    passwordHash: hash,
    googleId: null,
    avatarUrl: null,
    streakDays: 1,
    quizzesTaken: 0,
    avgConfidence: 0,
    points: 0,
    globalRank: existingUsers.length + 1,
  });
}

export async function createGoogleUser({ name, email, googleId, avatarUrl }) {
  const existingUsers = await listAllUsers();
  const nextNum = existingUsers.length + 1;

  return createPersistedUser({
    userCode: `STU-2026-${Date.now().toString(36).slice(-5).toUpperCase()}`,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: 'student',
    status: 'active',
    joinedAt: formatJoinedDate(),
    department: 'B.Tech CSE · Sem 1',
    initials: computeInitials(name),
    color: avatarColors[nextNum % avatarColors.length],
    passwordSalt: '',
    passwordHash: '',
    googleId,
    avatarUrl: avatarUrl || null,
    streakDays: 1,
    quizzesTaken: 0,
    avgConfidence: 0,
    points: 0,
    globalRank: existingUsers.length + 1,
  });
}

export async function addAuditLog(entry) {
  return addAuditLogEntry(entry);
}
