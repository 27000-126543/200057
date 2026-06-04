import { Request, Response } from 'express';
import { TaskService } from '../services/TaskService';

export class TaskController {
  static async createTask(req: Request, res: Response): Promise<void> {
    try {
      const { taskName, researchGroup, activeRegionId, observationDate } = req.body;

      if (!taskName || !researchGroup || !activeRegionId || !observationDate) {
        res.status(400).json({ error: '缺少必要参数' });
        return;
      }

      const createdBy = {
        id: 'default-user',
        username: 'admin',
        email: 'admin@example.com'
      };

      const task = await TaskService.createTask({
        taskName,
        researchGroup,
        activeRegionId,
        observationDate: new Date(observationDate),
        createdBy
      });

      res.status(201).json(task);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async getTasks(req: Request, res: Response): Promise<void> {
    try {
      const { status, researchGroup, activeRegionId, startDate, endDate, page = 1, limit = 20 } = req.query;

      const filters: any = {};
      if (status) filters.status = status;
      if (researchGroup) filters.researchGroup = researchGroup;
      if (activeRegionId) filters.activeRegionId = activeRegionId;
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;

      const result = await TaskService.getTasks(filters, Number(page), Number(limit));
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getTaskById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const task = await TaskService.getTaskById(id);

      if (!task) {
        res.status(404).json({ error: '任务不存在' });
        return;
      }

      res.json(task);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async submitTask(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const io = (req as any).io;
      const task = await TaskService.submitTask(id, io);
      res.json(task);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async pauseTask(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const io = (req as any).io;
      const task = await TaskService.pauseTask(id, io);
      res.json(task);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async resumeTask(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const io = (req as any).io;
      const task = await TaskService.resumeTask(id, io);
      res.json(task);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async rollbackTask(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const task = await TaskService.rollbackTask(id);
      res.json(task);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async uploadMagneticFieldData(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const file = req.file;

      if (!file) {
        res.status(400).json({ error: '请上传文件' });
        return;
      }

      const fileRef = await TaskService.uploadMagneticFieldData(id, {
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        path: file.path
      });

      res.json(fileRef);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async uploadCoronaImage(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const file = req.file;

      if (!file) {
        res.status(400).json({ error: '请上传文件' });
        return;
      }

      const fileRef = await TaskService.uploadCoronaImage(id, {
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        path: file.path
      });

      res.json(fileRef);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async getTaskStatus(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const status = await TaskService.getTaskStatus(id);
      res.json(status);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
}
