import { Request, Response } from 'express';
import { DashboardService } from '../services/DashboardService';

export class DashboardController {
  static async getDailyStats(req: Request, res: Response): Promise<void> {
    try {
      const stats = await DashboardService.getDailyStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getTrendData(req: Request, res: Response): Promise<void> {
    try {
      const { days = 7 } = req.query;
      const trendData = await DashboardService.getTrendData(Number(days));
      res.json(trendData);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getResearchGroupStatuses(req: Request, res: Response): Promise<void> {
    try {
      const statuses = await DashboardService.getResearchGroupStatuses();
      res.json(statuses);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getTaskDistribution(req: Request, res: Response): Promise<void> {
    try {
      const distribution = await DashboardService.getTaskDistribution();
      res.json(distribution);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getAlertStatistics(req: Request, res: Response): Promise<void> {
    try {
      const statistics = await DashboardService.getAlertStatistics();
      res.json(statistics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getResearchGroups(req: Request, res: Response): Promise<void> {
    try {
      const groups = await DashboardService.getResearchGroups();
      res.json(groups);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async createResearchGroup(req: Request, res: Response): Promise<void> {
    try {
      const { name, description, chiefScientist, chiefScientistEmail, members } = req.body;

      if (!name) {
        res.status(400).json({ error: '课题组名称不能为空' });
        return;
      }

      const group = await DashboardService.createResearchGroup({
        name,
        description,
        chiefScientist,
        chiefScientistEmail,
        members
      });

      res.status(201).json(group);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async suspendResearchGroup(req: Request, res: Response): Promise<void> {
    try {
      const { groupName } = req.params;
      const { reason } = req.body;

      if (!reason) {
        res.status(400).json({ error: '请提供暂停原因' });
        return;
      }

      const group = await DashboardService.suspendResearchGroup(groupName, reason);
      res.json(group);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async resumeResearchGroup(req: Request, res: Response): Promise<void> {
    try {
      const { groupName } = req.params;
      const group = await DashboardService.resumeResearchGroup(groupName);
      res.json(group);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
}
