import { Request, Response } from 'express';
import { AlertService } from '../services/AlertService';

export class AlertController {
  static async getActiveAlerts(req: Request, res: Response): Promise<void> {
    try {
      const alerts = await AlertService.getActiveAlerts();
      res.json(alerts);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getAlertById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const alert = await AlertService.getAlertById(id);

      if (!alert) {
        res.status(404).json({ error: '预警不存在' });
        return;
      }

      res.json(alert);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getAlertsByTaskId(req: Request, res: Response): Promise<void> {
    try {
      const { taskId } = req.params;
      const alerts = await AlertService.getAlertsByTaskId(taskId);
      res.json(alerts);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getAlertHistory(req: Request, res: Response): Promise<void> {
    try {
      const { alertLevel, status, startDate, endDate } = req.query;

      const filters: any = {};
      if (alertLevel) filters.alertLevel = alertLevel;
      if (status) filters.status = status;
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;

      const alerts = await AlertService.getAlertHistory(filters);
      res.json(alerts);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async reviewAlert(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { comment, geomagneticPrediction, satelliteAdvice } = req.body;

      if (!comment) {
        res.status(400).json({ error: '请输入复核意见' });
        return;
      }

      const reviewerId = 'default-reviewer';
      const reviewerName = '值班预报员';

      const alert = await AlertService.reviewAlert(
        id,
        reviewerId,
        reviewerName,
        comment,
        geomagneticPrediction,
        satelliteAdvice
      );

      const io = (req as any).io;
      if (io) {
        io.emit('alert:reviewed', alert);
      }

      res.json(alert);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async approveAlert(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      const approverId = 'default-approver';
      const approverName = '指挥中心审批';

      const alert = await AlertService.approveAlert(id, approverId, approverName);
      res.json(alert);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async rejectAlert(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { comment } = req.body;

      if (!comment) {
        res.status(400).json({ error: '请输入驳回理由' });
        return;
      }

      const reviewerId = 'default-reviewer';
      const reviewerName = '值班预报员';

      const alert = await AlertService.rejectAlert(id, reviewerId, reviewerName, comment);
      res.json(alert);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async generatePrediction(req: Request, res: Response): Promise<void> {
    try {
      const { cmeProbability, cmeVelocity = 500 } = req.body;

      if (cmeProbability === undefined) {
        res.status(400).json({ error: '缺少CME概率参数' });
        return;
      }

      const geomagneticPrediction = AlertService.generateGeomagneticPrediction(
        cmeProbability,
        cmeVelocity
      );

      const satelliteAdvice = AlertService.generateSatelliteAdvice(
        geomagneticPrediction.stormLevel
      );

      res.json({
        geomagneticPrediction,
        satelliteAdvice
      });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
}
