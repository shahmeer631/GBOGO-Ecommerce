import Admin from '../models/Admin.js';

/**
 * Build `meta` for ActivityLog when `req.user` comes from JWT (`isAuthenticated` + staff routes).
 */
export async function getAdminActorMetaFromJwt(req) {
  const id = req.user?.id;
  if (!id) {
    return { meta: {} };
  }
  const admin = await Admin.findById(id).select('fullName email role').lean();
  const role = admin?.role || req.user?.role || 'admin';
  return {
    meta: {
      actorId: id.toString(),
      actorRole: role,
      actorEmail: admin?.email || null,
      actorName: admin?.fullName || null
    }
  };
}

/**
 * Build `meta` when `req.user` is a full Mongoose Admin doc (e.g. `superAdminAuth`).
 */
export function getAdminActorMetaFromDoc(req) {
  const u = req.user;
  if (!u) return { meta: {} };
  const id = u._id || u.id;
  return {
    meta: {
      actorId: id?.toString?.() || String(id),
      actorRole: u.role || 'admin',
      actorEmail: u.email || null,
      actorName: u.fullName || null
    }
  };
}
