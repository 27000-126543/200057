import express from 'express';
import { AlertController } from '../controllers/AlertController';

const router = express.Router({ mergeParams: true });

router.get('/active', AlertController.getActiveAlerts);
router.get('/history', AlertController.getAlertHistory);
router.get('/task/:taskId', AlertController.getAlertsByTaskId);
router.get('/:id', AlertController.getAlertById);
router.put('/:id/review', AlertController.reviewAlert);
router.put('/:id/approve', AlertController.approveAlert);
router.put('/:id/reject', AlertController.rejectAlert);
router.post('/generate-prediction', AlertController.generatePrediction);

export default router;
