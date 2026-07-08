import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';

/** Financial / destructive platform actions: main admin only (DB role + JWT). */
const superAdminAuth = async (req, res, next) => {
    try {
        let token = req.headers.token;
        if (!token && req.headers.authorization) {
            const parts = req.headers.authorization.split(' ');
            if (parts.length === 2 && parts[0] === 'Bearer') {
                token = parts[1];
            }
        }
        if (!token) {
            return res.status(401).json({ success: false, message: 'Not authorized' });
        }
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Main administrator only' });
        }
        const admin = await Admin.findById(decoded.id);
        if (!admin || admin.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Main administrator only' });
        }
        req.user = admin;
        req.adminDecoded = decoded;
        next();
    } catch (error) {
        res.status(401).json({ success: false, message: 'Not authorized' });
    }
};

export default superAdminAuth;
