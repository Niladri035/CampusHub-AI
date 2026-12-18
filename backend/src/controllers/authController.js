import { config } from '../config/index.js';
import {
  addAuditLog,
  computeInitials,
  createGoogleUser,
  createUser,
  findUserByIdentifier,
  hashPassword,
  sanitizeUser,
  updatePersistedUser,
  verifyPassword,
} from '../data/usersStore.js';
import { extractBearerToken } from '../middleware/authMiddleware.js';
import { issueSessionToken, revokeSessionToken } from '../services/authService.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SELF_REGISTER_ROLES = ['student', 'teacher'];

function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || '127.0.0.1';
}

export const getAuthConfig = (req, res) => {
  res.json({
    success: true,
    data: {
      googleClientId: config.googleClientId || null,
    },
  });
};

export const login = async (req, res, next) => {
  try {
    const rawIdentifier = req.body?.identifier ?? req.body?.email ?? '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const requestedRole = typeof req.body?.role === 'string' ? req.body.role.trim().toLowerCase() : '';
    const rememberMe = req.body?.rememberMe !== false;

    if (typeof rawIdentifier !== 'string' || !rawIdentifier.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your email or user ID and password.',
      });
    }

    const user = await findUserByIdentifier(rawIdentifier);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      await addAuditLog({
        actor: rawIdentifier.trim().slice(0, 80),
        actorType: 'system',
        action: 'Failed login attempt',
        resource: 'Authentication',
        category: 'Authentication',
        ip: getClientIp(req),
        severity: 'warning',
      });
      return res.status(401).json({
        success: false,
        message: 'Invalid email/ID or password.',
      });
    }

    if (user.status === 'pending') {
      return res.status(403).json({
        success: false,
        message: 'Your account is pending administrator approval.',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended. Contact an administrator.',
      });
    }

    if (requestedRole && user.role !== requestedRole) {
      return res.status(403).json({
        success: false,
        message: `This account is registered as a ${user.role}, not ${requestedRole}.`,
      });
    }

    const session = await issueSessionToken(user, { rememberMe });
    await addAuditLog({
      actor: user.name,
      actorType: user.role,
      action: 'Logged in',
      resource: `${user.role} portal`,
      category: 'Authentication',
      ip: getClientIp(req),
      severity: 'info',
    });

    return res.status(200).json({
      success: true,
      data: {
        token: session.token,
        expiresAt: session.expiresAt,
        user: sanitizeUser(user),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const register = async (req, res, next) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const department = typeof req.body?.department === 'string' ? req.body.department.trim() : '';
    const role = typeof req.body?.role === 'string' ? req.body.role.trim().toLowerCase() : 'student';
    const rememberMe = req.body?.rememberMe !== false;

    if (!name || name.length < 2 || name.length > 80) {
      return res.status(400).json({
        success: false,
        message: 'Enter a full name between 2 and 80 characters.',
      });
    }

    if (!EMAIL_PATTERN.test(email) || email.length > 120) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid email address.',
      });
    }

    if (password.length < 6 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Password must be between 6 and 128 characters.',
      });
    }

    if (!SELF_REGISTER_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Registration is only available for student and teacher accounts.',
      });
    }

    if (await findUserByIdentifier(email)) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const user = await createUser({ name, email, password, role, department });
    const session = await issueSessionToken(user, { rememberMe });

    await addAuditLog({
      actor: user.name,
      actorType: user.role,
      action: 'Registered new account',
      resource: user.email,
      category: 'Authentication',
      ip: getClientIp(req),
      severity: 'info',
    });

    return res.status(201).json({
      success: true,
      data: {
        token: session.token,
        expiresAt: session.expiresAt,
        user: sanitizeUser(user),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const googleLogin = async (req, res, next) => {
  try {
    if (!config.googleClientId) {
      return res.status(503).json({
        success: false,
        message: 'Google Sign-In is not configured on this server.',
      });
    }

    const idToken = typeof req.body?.credential === 'string'
      ? req.body.credential.trim()
      : typeof req.body?.idToken === 'string'
        ? req.body.idToken.trim()
        : '';

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'A Google credential token is required.',
      });
    }

    const response = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      { signal: AbortSignal.timeout(10000) },
    );
    if (!response.ok) {
      return res.status(401).json({
        success: false,
        message: 'Google credential verification failed.',
      });
    }

    const tokenInfo = await response.json();
    if (
      tokenInfo.aud !== config.googleClientId ||
      tokenInfo.email_verified !== 'true' ||
      !tokenInfo.email
    ) {
      return res.status(401).json({
        success: false,
        message: 'Google token does not match this application.',
      });
    }

    let user = await findUserByIdentifier(tokenInfo.email);
    if (!user) {
      user = await createGoogleUser({
        name: tokenInfo.name || tokenInfo.email.split('@')[0],
        email: tokenInfo.email,
        googleId: tokenInfo.sub,
        avatarUrl: tokenInfo.picture || null,
      });
    } else {
      if (user.status === 'pending') {
        return res.status(403).json({
          success: false,
          message: 'Your account is pending administrator approval.',
        });
      }
      if (user.status === 'suspended') {
        return res.status(403).json({
          success: false,
          message: 'Your account has been suspended. Contact an administrator.',
        });
      }
      if (!user.googleId || (!user.avatarUrl && tokenInfo.picture)) {
        user = await updatePersistedUser(user.id, {
          googleId: tokenInfo.sub,
          avatarUrl: tokenInfo.picture || user.avatarUrl || null,
        });
      }
    }

    const session = await issueSessionToken(user, { rememberMe: req.body?.rememberMe !== false });
    await addAuditLog({
      actor: user.name,
      actorType: user.role,
      action: 'Logged in via Google',
      resource: `${user.role} portal`,
      category: 'Authentication',
      ip: getClientIp(req),
      severity: 'info',
    });

    return res.status(200).json({
      success: true,
      data: {
        token: session.token,
        expiresAt: session.expiresAt,
        user: sanitizeUser(user),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    const revokedUser = token ? await revokeSessionToken(token) : null;

    if (revokedUser) {
      await addAuditLog({
        actor: revokedUser.name,
        actorType: revokedUser.role,
        action: 'Logged out',
        resource: `${revokedUser.role} portal`,
        category: 'Authentication',
        ip: getClientIp(req),
        severity: 'info',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.',
    });
  } catch (error) {
    return next(error);
  }
};

export const getCurrentUser = (req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      user: sanitizeUser(req.user),
    },
  });
};

export const updateProfile = async (req, res, next) => {
  try {
    const updates = {};
    if (typeof req.body?.name === 'string') {
      const name = req.body.name.trim();
      if (name.length < 2 || name.length > 80) {
        return res.status(400).json({ success: false, message: 'Name must be 2–80 characters.' });
      }
      updates.name = name;
      updates.initials = computeInitials(name);
    }

    if (typeof req.body?.department === 'string') {
      const department = req.body.department.trim();
      if (department.length > 100) {
        return res.status(400).json({ success: false, message: 'Department must be up to 100 characters.' });
      }
      if (department) updates.department = department;
    }

    const updated = Object.keys(updates).length
      ? await updatePersistedUser(req.user.id, updates)
      : req.user;

    return res.status(200).json({
      success: true,
      data: { user: sanitizeUser(updated) },
    });
  } catch (error) {
    return next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'New password must be between 6 and 128 characters.',
      });
    }

    if (req.user.passwordHash && !verifyPassword(currentPassword, req.user.passwordSalt, req.user.passwordHash)) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    const { salt, hash } = hashPassword(newPassword);
    await updatePersistedUser(req.user.id, { passwordSalt: salt, passwordHash: hash });
    await addAuditLog({
      actor: req.user.name,
      actorType: req.user.role,
      action: 'Updated account password',
      resource: req.user.email,
      category: 'Authentication',
      ip: getClientIp(req),
      severity: 'info',
    });

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    return next(error);
  }
};
