import {
  listAuditLogs,
  listModerationItems,
  resolveModerationItem,
} from '../data/persistence.js';
import {
  addAuditLog,
  deletePersistedUser,
  listAllUsers,
  sanitizeUser,
  updatePersistedUser,
} from '../data/usersStore.js';

const VALID_STATUSES = ['active', 'pending', 'suspended'];
const VALID_MODERATION_ACTIONS = ['approve', 'remove'];

// GET /api/admin/overview
export const getAdminOverview = async (req, res, next) => {
  try {
    const [users, moderationQueue, recentLogs] = await Promise.all([
      listAllUsers(),
      listModerationItems(),
      listAuditLogs(4),
    ]);

    return res.json({
      success: true,
      data: {
        stats: {
          totalUsers: users.length,
          notesIndexed: '12.4k',
          pendingModeration: moderationQueue.length,
          uptime: '99.9%',
        },
        moderationQueue,
        recentLogs,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/admin/users
export const getUsers = async (req, res, next) => {
  try {
    const users = await listAllUsers();
    return res.json({ success: true, data: users.map(sanitizeUser) });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/admin/users/:id/status
export const updateUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be active, pending, or suspended.',
      });
    }

    if (req.user && String(req.user.id) === String(id) && status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'You cannot suspend or deactivate your own active admin session.',
      });
    }

    const updated = await updatePersistedUser(id, { status });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await addAuditLog({
      actor: req.user?.name || 'Admin',
      actorType: 'admin',
      action: `Updated user status to ${status}`,
      resource: updated.name,
      category: 'Authentication',
      ip: req.ip || '127.0.0.1',
      severity: 'info',
    });

    return res.json({ success: true, data: sanitizeUser(updated) });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/admin/users/:id
export const deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (req.user && String(req.user.id) === String(id)) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own active admin account.',
      });
    }

    const deleted = await deletePersistedUser(id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await addAuditLog({
      actor: req.user?.name || 'Admin',
      actorType: 'admin',
      action: 'Deleted user account',
      resource: deleted.email || deleted.name,
      category: 'Authentication',
      ip: req.ip || '127.0.0.1',
      severity: 'warning',
    });

    return res.json({ success: true, data: sanitizeUser(deleted) });
  } catch (error) {
    return next(error);
  }
};

// GET /api/admin/moderation
export const getModeration = async (req, res, next) => {
  try {
    const queue = await listModerationItems();
    return res.json({ success: true, data: queue });
  } catch (error) {
    return next(error);
  }
};

// POST /api/admin/moderation/:id/resolve
export const resolveModeration = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { action } = req.body || {};

    if (!VALID_MODERATION_ACTIONS.includes(action)) {
      return res.status(400).json({
        success: false,
        message: 'Action must be approve or remove.',
      });
    }

    const resolvedItem = await resolveModerationItem(id, action);
    if (!resolvedItem) {
      return res.status(404).json({ success: false, message: 'Item not found' });
    }

    await addAuditLog({
      actor: req.user?.name || 'Admin',
      actorType: 'admin',
      action: `${action === 'approve' ? 'Approved' : 'Removed'} flagged content`,
      resource: resolvedItem.title,
      category: 'Moderation',
      ip: req.ip || '127.0.0.1',
      severity: action === 'remove' ? 'warning' : 'info',
    });

    return res.json({ success: true, data: resolvedItem });
  } catch (error) {
    return next(error);
  }
};

// GET /api/admin/reports
export const getReports = (req, res) => {
  res.json({
    success: true,
    data: {
      userGrowth: [
        { month: 'Aug', users: 2800, docs: 8200 },
        { month: 'Sep', users: 3100, docs: 9800 },
        { month: 'Oct', users: 3620, docs: 11200 },
        { month: 'Nov', users: 3842, docs: 12480 },
      ],
      usageBySubject: [
        { subject: 'DSA', usage: 78, queries: 420 },
        { subject: 'DBMS', usage: 61, queries: 310 },
        { subject: 'Operating Systems', usage: 55, queries: 280 },
        { subject: 'Computer Networks', usage: 48, queries: 245 },
        { subject: 'Mathematics', usage: 35, queries: 180 },
      ],
      systemMetrics: {
        totalQueries: '1,204 / day',
        avgLatency: '180ms',
        uptime: '99.9%',
      },
    },
  });
};

// GET /api/admin/audit-logs
export const getAuditLogs = async (req, res, next) => {
  try {
    const logs = await listAuditLogs(50);
    return res.json({ success: true, data: logs });
  } catch (error) {
    return next(error);
  }
};
