import { Router } from 'express';
import { ReportController } from '../controllers/ReportController';

const router = Router();

router.get('/:taskId', ReportController.generateReport);
router.get('/export/magnetic-field', ReportController.exportMagneticFieldData);
router.get('/export/alerts', ReportController.exportAlertHistory);

export default router;
