import { Router } from 'express';
import { ReportController } from '../controllers/ReportController';

const router = Router();

router.get('/export/magnetic-field', ReportController.exportMagneticFieldData);
router.get('/export/alerts', ReportController.exportAlertHistory);
router.get('/:taskId', ReportController.generateReport);

export default router;
