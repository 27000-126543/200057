import express from 'express';
import { RecommendationController } from '../controllers/RecommendationController';

const router = express.Router({ mergeParams: true });

router.get('/', RecommendationController.getRecommendations);
router.get('/bands', RecommendationController.getObservationBands);

export default router;
