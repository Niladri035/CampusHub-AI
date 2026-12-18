import { verifySessionToken } from '../services/authService.js';

export function extractBearerToken(req) {
  const header = req.get('authorization') || '';
  if (!header.toLowerCase().startsWith('bearer ')) return null;
  return header.slice(7).trim() || null;
}

/**
 * Require a valid, non-revoked bearer token on protected routes.
 */
export async function authenticate(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    const verified = await verifySessionToken(token);
    if (!verified) {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired or been logged out. Please log in again.',
      });
    }

    req.user = verified.user;
    req.authClaims = verified.claims;
    req.authToken = token;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Restrict route access to specific authenticated user roles.
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this resource.',
      });
    }

    return next();
  };
}
