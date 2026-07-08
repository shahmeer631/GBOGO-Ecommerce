import jwt from 'jsonwebtoken'

export const isAuthenticated = async (req, res, next) => {
    try {
        const token = req.headers.token;

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Please login to access this resource'
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        res.status(401).json({
            success: false,
            message: 'Invalid or expired token'
        });
    }
};

/** Listing/seller product routes: allow legacy seller JWT, unified buyer JWT (`role: user`), or legacy tokens with only `id`. */
export const isSeller = (req, res, next) => {
    const r = req.user?.role;
    if (r === 'admin') {
        return res.status(403).json({
            success: false,
            message: 'Use a member account to manage product listings'
        });
    }
    if (r === 'seller' || r === 'user' || (r === undefined && req.user?.id)) {
        return next();
    }
    return res.status(403).json({
        success: false,
        message: 'Only sellers can access this resource'
    });
};

/** Main admin or sub-admin (product approval, admin panel read/moderation) */
export const isStaffAdmin = (req, res, next) => {
    const r = req.user?.role;
    if (r === 'admin' || r === 'sub_admin') {
        return next();
    }
    return res.status(403).json({
        success: false,
        message: 'Admin access required'
    });
};

/** Only main admin: sub-admins, user/vendor removal, payouts, registering staff */
export const isSuperAdmin = (req, res, next) => {
    if (req.user?.role === 'admin') {
        return next();
    }
    return res.status(403).json({
        success: false,
        message: 'Main administrator access required'
    });
};

/** @deprecated Use isStaffAdmin or isSuperAdmin */
export const isAdmin = isStaffAdmin;