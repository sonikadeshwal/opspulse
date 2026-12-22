import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './authRoutes.js';
import serviceRoutes from './serviceRoutes.js';
import incidentRoutes from './incidentRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({
    success: true,
    status: 'ok',
    database: dbStates[mongoose.connection.readyState] || 'unknown',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/services', serviceRoutes);
router.use('/incidents', incidentRoutes);
router.use('/', dashboardRoutes);

export default router;
