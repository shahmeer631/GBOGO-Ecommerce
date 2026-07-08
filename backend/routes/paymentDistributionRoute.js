import express from 'express';
import { 
    getPendingPayouts, 
    getAllPayouts, 
    approvePayout, 
    markPayoutAsPaid, 
    getPayoutStats, 
    getSellerPayouts, 
    markPayoutAsFailed,
    markPayoutAsCancelled
} from '../controllers/paymentDistributionController.js';
import superAdminAuth from '../middleware/superAdminAuth.js';
import { isAuthenticated as auth } from '../middleware/auth.js';

const router = express.Router();

// Admin routes (main administrator only — financial actions)
router.get('/admin/pending', superAdminAuth, getPendingPayouts);
router.get('/admin/all', superAdminAuth, getAllPayouts);
router.get('/admin/stats', superAdminAuth, getPayoutStats);
router.post('/admin/approve', superAdminAuth, approvePayout);
router.post('/admin/mark-paid', superAdminAuth, markPayoutAsPaid);
router.post('/admin/mark-failed', superAdminAuth, markPayoutAsFailed);
router.post('/admin/mark-cancelled', superAdminAuth, markPayoutAsCancelled);

// Seller routes (require seller authentication)
router.get('/seller/history', auth, getSellerPayouts);

export default router; 