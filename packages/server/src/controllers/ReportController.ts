import { Request, Response } from 'express';
import { ReportService } from '../services/ReportService';
import fs from 'fs';

export class ReportController {
  static async generateReport(req: Request, res: Response): Promise<void> {
    try {
      const { taskId } = req.params;
      const pdfBuffer = await ReportService.generateSimulationReport(taskId);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="simulation-report-${taskId}.pdf"`
      );
      res.send(pdfBuffer);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async exportMagneticFieldData(req: Request, res: Response): Promise<void> {
    try {
      const { activeRegionId, startDate, endDate } = req.query;

      const filePath = await ReportService.exportMagneticFieldData(
        activeRegionId as string,
        startDate as string,
        endDate as string
      );

      const filename = filePath.split('/').pop();
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async exportAlertHistory(req: Request, res: Response): Promise<void> {
    try {
      const { startDate, endDate, alertLevel } = req.query;

      const filePath = await ReportService.exportAlertHistory(
        startDate as string,
        endDate as string,
        alertLevel as string
      );

      const filename = filePath.split('/').pop();
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      const fileStream = fs.createReadStream(filePath);
      fileStream.pipe(res);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
}
