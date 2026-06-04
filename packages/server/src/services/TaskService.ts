import SimulationTask from '../models/SimulationTask';
import ResearchGroup from '../models/ResearchGroup';
import { TaskStatus, SimulationIterationData } from '../types';
import { TaskStateMachine } from './TaskStateMachine';
import { SimulationEngine } from './SimulationEngine';
import { AlertService } from './AlertService';
import { v4 as uuidv4 } from 'uuid';

const activeSimulations = new Map<string, SimulationEngine>();

export class TaskService {
  static async createTask(data: {
    taskName: string;
    researchGroup: string;
    activeRegionId: string;
    observationDate: Date;
    createdBy: { id: string; username: string; email: string };
  }): Promise<any> {
    const group = await ResearchGroup.findOne({ name: data.researchGroup });
    if (group?.isSuspended) {
      throw new Error('该课题组已被暂停，无法创建新任务');
    }

    const taskNo = `SIM-${Date.now()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
    
    const task = new SimulationTask({
      taskNo,
      taskName: data.taskName,
      researchGroup: data.researchGroup,
      activeRegionId: data.activeRegionId,
      observationDate: data.observationDate,
      createdBy: data.createdBy,
      freeEnergyThreshold: 1e32,
      approvals: [
        { level: 'EXPERT', status: 'PENDING' },
        { level: 'CENTER', status: 'PENDING' }
      ]
    });

    await task.save();

    if (group) {
      group.totalTasks++;
      await group.save();
    }

    return task;
  }

  static async getTasks(filters: any = {}, page = 1, limit = 20): Promise<{ tasks: any[]; total: number }> {
    const query: any = {};
    
    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.researchGroup) {
      query.researchGroup = filters.researchGroup;
    }
    if (filters.activeRegionId) {
      query.activeRegionId = filters.activeRegionId;
    }
    if (filters.startDate && filters.endDate) {
      query.createdAt = {
        $gte: new Date(filters.startDate),
        $lte: new Date(filters.endDate)
      };
    }

    const total = await SimulationTask.countDocuments(query);
    const tasks = await SimulationTask.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return { tasks, total };
  }

  static async getTaskById(taskId: string): Promise<any> {
    return SimulationTask.findById(taskId);
  }

  static async submitTask(taskId: string, io?: any): Promise<any> {
    const task = await SimulationTask.findById(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }

    if (task.status !== TaskStatus.PENDING_SUBMIT) {
      throw new Error('只有待提交状态的任务可以提交');
    }

    const group = await ResearchGroup.findOne({ name: task.researchGroup });
    if (group?.isSuspended) {
      throw new Error('该课题组已被暂停，无法提交任务');
    }

    if (!task.magneticFieldData) {
      throw new Error('请先上传磁场观测数据');
    }

    if (task.coronaImages.length === 0) {
      throw new Error('请先上传日冕图像序列');
    }

    const stateMachine = new TaskStateMachine(task.status);
    if (!stateMachine.transition(TaskStatus.DATA_VALIDATION)) {
      throw new Error('状态转换失败');
    }

    task.addStatusRecord(TaskStatus.DATA_VALIDATION, '开始数据校验');
    await task.save();

    if (io) {
      io.emit('task:status:updated', { taskId, status: task.status });
    }

    setImmediate(() => this.executeSimulation(taskId, io));

    return task;
  }

  private static async executeSimulation(taskId: string, io?: any): Promise<void> {
    try {
      let task = await SimulationTask.findById(taskId);
      if (!task) return;

      const engine = new SimulationEngine(taskId, task.totalIterations, task.freeEnergyThreshold);
      activeSimulations.set(taskId, engine);

      const validationResult = await engine.validateData();
      task = await SimulationTask.findById(taskId);
      if (!task) return;

      if (!validationResult.valid) {
        task.addStatusRecord(TaskStatus.PENDING_SUBMIT, `数据校验失败: ${validationResult.message}`);
        await task.save();
        if (io) io.emit('task:status:updated', { taskId, status: task.status });
        return;
      }

      const stateMachine = new TaskStateMachine(task.status);
      if (stateMachine.transition(TaskStatus.MODEL_INIT)) {
        task.addStatusRecord(TaskStatus.MODEL_INIT, '数据校验通过，开始模型初始化');
        await task.save();
        if (io) io.emit('task:status:updated', { taskId, status: task.status });
      }

      const initResult = await engine.initializeModel();
      task = await SimulationTask.findById(taskId);
      if (!task) return;

      if (!initResult.success) {
        task.addStatusRecord(TaskStatus.ERROR_ROLLBACK, `模型初始化失败: ${initResult.message}`);
        await task.save();
        if (io) io.emit('task:status:updated', { taskId, status: task.status });
        return;
      }

      const stateMachine2 = new TaskStateMachine(task.status);
      if (stateMachine2.transition(TaskStatus.ITERATING)) {
        task.addStatusRecord(TaskStatus.ITERATING, '模型初始化完成，开始迭代计算');
        await task.save();
        if (io) io.emit('task:status:updated', { taskId, status: task.status });
      }

      engine.setIterationCallback(async (data: SimulationIterationData) => {
        const currentTask = await SimulationTask.findById(taskId);
        if (!currentTask) {
          engine.stop();
          return;
        }

        currentTask.currentIteration = data.iteration;
        currentTask.freeEnergy = data.freeEnergy;
        currentTask.instabilityIndex = data.instabilityIndex;
        currentTask.cmeProbability = data.cmeProbability;
        currentTask.iterationData.push(data);
        
        if (currentTask.iterationData.length > 100) {
          currentTask.iterationData = currentTask.iterationData.slice(-100);
        }

        await currentTask.save();

        if (io) {
          io.emit('task:progress:updated', {
            taskId,
            iteration: data.iteration,
            totalIterations: currentTask.totalIterations,
            freeEnergy: data.freeEnergy,
            instabilityIndex: data.instabilityIndex,
            cmeProbability: data.cmeProbability
          });
        }

        const alerts = await AlertService.checkAndCreateAlerts(
          taskId,
          currentTask.taskNo,
          data.freeEnergy,
          currentTask.freeEnergyThreshold,
          data.instabilityIndex,
          data.cmeProbability
        );

        if (alerts.length > 0 && io) {
          alerts.forEach(alert => {
            io.emit('alert:created', alert);
          });
        }
      });

      engine.setCompletionCallback(async () => {
        const currentTask = await SimulationTask.findById(taskId);
        if (!currentTask) return;

        const stateMachine3 = new TaskStateMachine(currentTask.status);
        if (stateMachine3.transition(TaskStatus.ANALYSIS_DONE)) {
          currentTask.addStatusRecord(TaskStatus.ANALYSIS_DONE, '迭代计算完成，分析结束');
          
          const result = engine.generateSimulationResult();
          currentTask.simulationResult = result;
          currentTask.flareIntensity = Math.max(...result.flareIntensityCurve);
          
          await currentTask.save();
          
          if (io) {
            io.emit('task:status:updated', { taskId, status: currentTask.status });
          }

          const group = await ResearchGroup.findOne({ name: currentTask.researchGroup });
          if (group) {
            group.completedTasks++;
            await group.save();
          }
        }

        activeSimulations.delete(taskId);
      });

      engine.setErrorCallback(async (error: string) => {
        const currentTask = await SimulationTask.findById(taskId);
        if (!currentTask) return;

        const stateMachine3 = new TaskStateMachine(currentTask.status);
        if (stateMachine3.transition(TaskStatus.ERROR_ROLLBACK)) {
          currentTask.addStatusRecord(TaskStatus.ERROR_ROLLBACK, `计算异常: ${error}，正在回退`);
          
          if (error === '数值爆炸') {
            currentTask.numericalExplosionCount++;
            
            const group = await ResearchGroup.findOne({ name: currentTask.researchGroup });
            if (group) {
              group.numericalExplosionCount++;
              group.lastExplosionTime = new Date();
              group.failedTasks++;
              
              if (group.numericalExplosionCount >= 3) {
                group.isSuspended = true;
                group.suspensionReason = `连续${group.numericalExplosionCount}次数值爆炸，自动暂停`;
                group.suspensionTime = new Date();
              }
              
              await group.save();
            }
          }
          
          await currentTask.save();
          
          if (io) {
            io.emit('task:status:updated', { taskId, status: currentTask.status });
          }
        }

        activeSimulations.delete(taskId);
      });

      await engine.start();

    } catch (error) {
      console.error('模拟执行错误:', error);
      const task = await SimulationTask.findById(taskId);
      if (task) {
        task.addStatusRecord(TaskStatus.ERROR_ROLLBACK, `系统错误: ${error}`);
        await task.save();
        if (io) io.emit('task:status:updated', { taskId, status: task.status });
      }
    }
  }

  static async pauseTask(taskId: string, io?: any): Promise<any> {
    const task = await SimulationTask.findById(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }

    if (task.status !== TaskStatus.ITERATING) {
      throw new Error('只有迭代计算状态的任务可以暂停');
    }

    const engine = activeSimulations.get(taskId);
    if (engine) {
      engine.pause();
    }

    task.addStatusRecord(TaskStatus.PAUSED, '任务已暂停');
    await task.save();

    if (io) {
      io.emit('task:status:updated', { taskId, status: task.status });
    }

    return task;
  }

  static async resumeTask(taskId: string, io?: any): Promise<any> {
    const task = await SimulationTask.findById(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }

    if (task.status !== TaskStatus.PAUSED) {
      throw new Error('只有已暂停状态的任务可以恢复');
    }

    const engine = activeSimulations.get(taskId);
    if (engine) {
      engine.resume();
    }

    task.addStatusRecord(TaskStatus.ITERATING, '任务已恢复');
    task.status = TaskStatus.ITERATING;
    await task.save();

    if (io) {
      io.emit('task:status:updated', { taskId, status: task.status });
    }

    return task;
  }

  static async rollbackTask(taskId: string): Promise<any> {
    const task = await SimulationTask.findById(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }

    if (task.status !== TaskStatus.ERROR_ROLLBACK) {
      throw new Error('只有异常回退状态的任务可以回退');
    }

    task.addStatusRecord(TaskStatus.PENDING_SUBMIT, '回退完成，返回待提交状态');
    task.status = TaskStatus.PENDING_SUBMIT;
    await task.save();

    return task;
  }

  static async uploadMagneticFieldData(
    taskId: string,
    fileData: { originalName: string; mimeType: string; size: number; path: string }
  ): Promise<any> {
    const task = await SimulationTask.findById(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }

    const fileRef = {
      id: uuidv4(),
      filename: `${Date.now()}_${fileData.originalName}`,
      originalName: fileData.originalName,
      mimeType: fileData.mimeType,
      size: fileData.size,
      path: fileData.path,
      uploadedAt: new Date()
    };

    task.magneticFieldData = fileRef;
    await task.save();

    return fileRef;
  }

  static async uploadCoronaImage(
    taskId: string,
    fileData: { originalName: string; mimeType: string; size: number; path: string }
  ): Promise<any> {
    const task = await SimulationTask.findById(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }

    const fileRef = {
      id: uuidv4(),
      filename: `${Date.now()}_${fileData.originalName}`,
      originalName: fileData.originalName,
      mimeType: fileData.mimeType,
      size: fileData.size,
      path: fileData.path,
      uploadedAt: new Date()
    };

    task.coronaImages.push(fileRef);
    await task.save();

    return fileRef;
  }

  static async getTaskStatus(taskId: string): Promise<any> {
    const task = await SimulationTask.findById(taskId).select('status currentIteration totalIterations freeEnergy instabilityIndex cmeProbability statusHistory');
    if (!task) {
      throw new Error('任务不存在');
    }
    return task;
  }
}
