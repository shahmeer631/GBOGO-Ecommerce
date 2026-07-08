import express from 'express';
import { 
    login, 
    registerAdmin, 
    adminLogin, 
    listSubAdmins,
    deleteSubAdmin,
    verifyEmailOTP, 
    verifyPhoneOTP, 
    sendEmailOTP, 
    sendPhoneOTP,
    requestPasswordReset,
    resetPassword
} from '../controllers/authController.js';
import { isAuthenticated, isSuperAdmin } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.post('/login', login);
router.post('/verify/email', verifyEmailOTP);
router.post('/verify/phone', verifyPhoneOTP);
router.post('/send-otp/email', sendEmailOTP);
router.post('/send-otp/phone', sendPhoneOTP);
router.post('/forgot-password', requestPasswordReset);
router.post('/reset-password', resetPassword);
router.post('/send-email-otp', sendEmailOTP);
router.post('/send-phone-otp', sendPhoneOTP);
router.post('/verify-email-otp', verifyEmailOTP);
router.post('/verify-phone-otp', verifyPhoneOTP);

// Admin routes
router.post('/admin/first-register', registerAdmin);
router.post('/admin/register', isAuthenticated, isSuperAdmin, registerAdmin);
router.get('/admin/sub-admins', isAuthenticated, isSuperAdmin, listSubAdmins);
router.delete('/admin/sub-admins/:id', isAuthenticated, isSuperAdmin, deleteSubAdmin);
router.post('/admin/login', adminLogin);

export default router; 