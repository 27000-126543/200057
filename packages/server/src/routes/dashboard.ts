import express from 'express';
import { DashboardController } from '../controllers/DashboardController';

const router = express.Router({ mergeParams: true });

router.get('/stats', DashboardController.getDailyStats);
router.get('/trends', DashboardController.getTrendData);
router.get('/task-distribution', DashboardController.getTaskDistribution);
router.get('/alert-statistics', DashboardController.getAlertStatistics);
router.get('/research-groups', DashboardController.getResearchGroups);
router.get('/research-groups/statuses', DashboardController.getResearchGroupStatuses);
router.post('/research-groups', DashboardController.createResearchGroup);
router.put('/research-groups/:groupName/suspend', DashboardController.suspendResearchGroup);
router.put('/research-groups/:groupName/resume', DashboardController.resumeResearchGroup);

export default router;
