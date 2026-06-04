import { Request, Response } from 'express';
import { RecommendationService } from '../services/RecommendationService';

export class RecommendationController {
  static async getRecommendations(req: Request, res: Response): Promise<void> {
    try {
      const { activeRegionId } = req.query;
      const recommendations = await RecommendationService.getRecommendations(
        activeRegionId as string
      );
      res.json(recommendations);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getObservationBands(req: Request, res: Response): Promise<void> {
    try {
      const bands = await RecommendationService.getObservationBands();
      res.json(bands);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
}
