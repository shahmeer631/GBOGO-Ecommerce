import ActivityLog from '../models/ActivityLog.js';
import User from '../models/User.js';
import Seller from '../models/Seller.js';
import Admin from '../models/Admin.js';
import userModel from '../models/userModel.js';

const PRODUCT_TYPES = ['product_approval'];
const PAYMENT_TYPES = ['payout_approval', 'payout_paid', 'payout_failed', 'payout_cancelled'];

// Log a new activity
export const logActivity = async (req, res) => {
  try {
    const log = await ActivityLog.create(req.body);
    res.status(201).json({ success: true, log });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to log activity', error: err.message });
  }
};

// Get activity logs (main admin + sub-admin)
export const getLogs = async (req, res) => {
  try {
    const { actionType, user, userModel: um, from, to, status, category, limit: limitQ } = req.query;
    const filter = {};
    if (actionType) {
      filter.actionType = actionType;
    } else if (category === 'product') {
      filter.actionType = { $in: PRODUCT_TYPES };
    } else if (category === 'payment') {
      filter.actionType = { $in: PAYMENT_TYPES };
    } else if (category === 'other') {
      filter.actionType = { $nin: [...PRODUCT_TYPES, ...PAYMENT_TYPES] };
    }
    if (user) filter.user = user;
    if (um) filter.userModel = um;
    if (status) filter.status = status;
    if (from || to) {
      filter.timestamp = {};
      if (from) filter.timestamp.$gte = new Date(from);
      if (to) filter.timestamp.$lte = new Date(to);
    }

    const limit = Math.min(parseInt(limitQ, 10) || 500, 2000);
    let logs = await ActivityLog.find(filter).sort({ timestamp: -1 }).limit(limit).lean();

    for (const log of logs) {
      log.actorRole = log.meta?.actorRole;
      log.actorEmail = log.meta?.actorEmail;
      log.actorName = log.meta?.actorName;
      log.actorRoleLabel =
        log.meta?.actorRole === 'sub_admin'
          ? 'Sub-admin'
          : log.userModel === 'admin'
            ? 'Administrator'
            : '';

      if (log.user && log.userModel === 'user') {
        let u = await userModel.findById(log.user).lean();
        if (!u) u = await User.findById(log.user).lean();
        log.userName = u ? u.name || u.fullName || u.email : undefined;
      } else if (log.user && log.userModel === 'seller') {
        const s = await Seller.findById(log.user).lean();
        log.userName = s ? s.fullName || s.email : undefined;
      } else if (log.user && log.userModel === 'admin') {
        const a = await Admin.findById(log.user).select('fullName email role').lean();
        log.userName = log.meta?.actorName || a?.fullName || a?.email || String(log.user);
        if (!log.actorRoleLabel && a?.role === 'sub_admin') {
          log.actorRoleLabel = 'Sub-admin';
        }
      }
    }

    res.json({ success: true, logs });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch logs', error: err.message });
  }
};

export const getUserActivity = async (req, res) => {
  try {
    const userId = req.user.id;
    const activities = await ActivityLog.find({ userId })
      .sort({ timestamp: -1 })
      .limit(10);
    res.json({ success: true, activities });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch activity log' });
  }
};
