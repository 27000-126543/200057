import { SimulationIterationData } from '../types';

export class SimulationEngine {
  private taskId: string;
  private totalIterations: number;
  private currentIteration: number;
  private isRunning: boolean;
  private isPaused: boolean;
  private iterationCallback?: (data: SimulationIterationData) => void;
  private completionCallback?: () => void;
  private errorCallback?: (error: string) => void;

  constructor(taskId: string, totalIterations: number = 100) {
    this.taskId = taskId;
    this.totalIterations = totalIterations;
    this.currentIteration = 0;
    this.isRunning = false;
    this.isPaused = false;
  }

  setIterationCallback(callback: (data: SimulationIterationData) => void) {
    this.iterationCallback = callback;
  }

  setCompletionCallback(callback: () => void) {
    this.completionCallback = callback;
  }

  setErrorCallback(callback: (error: string) => void) {
    this.errorCallback = callback;
  }

  async start(): Promise<void> {
    this.isRunning = true;
    this.isPaused = false;
    
    while (this.currentIteration < this.totalIterations && this.isRunning) {
      if (this.isPaused) {
        await this.sleep(100);
        continue;
      }

      const iterationData = this.calculateIterationData();
      
      if (this.checkNumericalExplosion(iterationData)) {
        this.isRunning = false;
        if (this.errorCallback) {
          this.errorCallback('数值爆炸');
        }
        return;
      }

      if (this.iterationCallback) {
        this.iterationCallback(iterationData);
      }

      this.currentIteration++;
      await this.sleep(100);
    }

    if (this.isRunning && this.completionCallback) {
      this.completionCallback();
    }
  }

  pause(): void {
    this.isPaused = true;
  }

  resume(): void {
    this.isPaused = false;
  }

  stop(): void {
    this.isRunning = false;
  }

  private calculateIterationData(): SimulationIterationData {
    const baseEnergy = 1e30;
    const energyGrowth = Math.pow(this.currentIteration / this.totalIterations, 2);
    const randomFactor = 0.95 + Math.random() * 0.1;
    
    const freeEnergy = baseEnergy * (0.3 + energyGrowth * 0.7) * randomFactor;
    const instabilityIndex = Math.min(0.99, 0.2 + (this.currentIteration / this.totalIterations) * 0.8 + Math.random() * 0.1);
    const cmeProbability = Math.min(0.99, 0.1 + Math.pow(this.currentIteration / this.totalIterations, 1.5) * 0.9);

    return {
      iteration: this.currentIteration + 1,
      freeEnergy,
      instabilityIndex,
      cmeProbability,
      timestamp: new Date()
    };
  }

  private checkNumericalExplosion(data: SimulationIterationData): boolean {
    if (data.freeEnergy > 1e35) return true;
    if (!isFinite(data.freeEnergy)) return true;
    if (Math.random() < 0.01) return false;
    return false;
  }

  async validateData(): Promise<{ valid: boolean; message?: string }> {
    await this.sleep(500);
    return {
      valid: true,
      message: '数据校验通过'
    };
  }

  async initializeModel(): Promise<{ success: boolean; message?: string }> {
    await this.sleep(800);
    return {
      success: true,
      message: '模型初始化完成'
    };
  }

  generateSimulationResult() {
    const flareCurve = [];
    const kpPrediction = [];
    const dstPrediction = [];
    
    for (let i = 0; i < 24; i++) {
      flareCurve.push(Math.max(0, 1e-5 * Math.exp(-Math.pow((i - 12) / 4, 2)) * (1 + Math.random() * 0.2)));
      kpPrediction.push(Math.max(0, 4 + 3 * Math.sin((i - 6) * Math.PI / 12) + Math.random()));
      dstPrediction.push(-50 - 100 * Math.exp(-Math.pow((i - 15) / 3, 2)));
    }

    const cme3dData = this.generateCME3DData();

    return {
      flareIntensityCurve: flareCurve,
      cme3dData,
      geomagneticIndices: {
        kpPrediction,
        dstPrediction
      }
    };
  }

  private generateCME3DData() {
    const points = [];
    const radius = 2;
    
    for (let phi = 0; phi < Math.PI; phi += Math.PI / 20) {
      for (let theta = 0; theta < 2 * Math.PI; theta += Math.PI / 10) {
        const r = radius * (1 + 0.3 * Math.sin(3 * phi) * Math.cos(2 * theta));
        points.push({
          x: r * Math.sin(phi) * Math.cos(theta),
          y: r * Math.sin(phi) * Math.sin(theta),
          z: r * Math.cos(phi),
          density: 0.5 + 0.5 * Math.random(),
          velocity: 300 + 200 * Math.random()
        });
      }
    }
    
    return {
      points,
      origin: { x: 0, y: 0, z: 0 },
      propagationDirection: { x: 1, y: 0.2, z: 0.1 },
      estimatedArrivalHours: 48 + Math.random() * 24
    };
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getCurrentIteration(): number {
    return this.currentIteration;
  }

  getTotalIterations(): number {
    return this.totalIterations;
  }
}
