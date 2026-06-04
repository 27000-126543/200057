import { Router } from 'express';
import { RecommendationController } from '../controllers/RecommendationController';

const router = Router();

router.get('/', RecommendationController.getRecommendations);
router.get('/bands', RecommendationController.getObservationBands);

export default router;
