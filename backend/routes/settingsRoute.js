import express from 'express';
import { getSettings, updateSettings, getCompanyNetWorth, adjustCompanyNetWorth } from '../controllers/settingsController.js';
import superAdminAuth from '../middleware/superAdminAuth.js';

const router = express.Router();

router.get('/', getSettings);
router.put('/', superAdminAuth, updateSettings);
router.get('/net-worth', superAdminAuth, getCompanyNetWorth);
router.post('/net-worth/adjust', superAdminAuth, adjustCompanyNetWorth);

export default router; 