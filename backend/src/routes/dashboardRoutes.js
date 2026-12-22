import { Router } from 'express';
import {
  getDashboardSummary,
  getPublicStatusBoard,
} from '../controllers/dashboardController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.get('/public/status', getPublicStatusBoard);
router.get('/dashboard/summary', requireAuth, getDashboardSummary);

export default router;
