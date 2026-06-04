import { SimulationIterationData } from '../types';

interface SimulationConfig {
  freeEnergyThreshold: number;
  totalIterations: number;
  magneticFieldStrength: number;
  activeRegionArea: number;
}

export class SimulationEngine {
  private taskId: string;
  private totalIterations: number;
  private currentIteration: number;
  private isRunning: boolean;
  private isPaused: boolean;
  private iterationCallback?: (data: SimulationIterationData) => void;
  private completionCallback?: () => void;
  private errorCallback?: (error: string) => void;

  private config: SimulationConfig;
  private freeEnergy: number;
  private instabilityIndex: number;
  private cmeProbability: number;
  private cmeTriggered: boolean;
  private energyAccumulationRate: number;
  private reconnectionEvents: number[];
  private lastEnergyDelta: number;

  constructor(taskId: string, totalIterations: number = 100, freeEnergyThreshold: number = 1e32) {
    this.taskId = taskId;
    this.totalIterations = totalIterations;
    this.currentIteration = 0;
    this.isRunning = false;
    this.isPaused = false;

    this.config = {
      freeEnergyThreshold,
      totalIterations,
      magneticFieldStrength: 1000 + Math.random() * 2000,
      activeRegionArea: 1e18 + Math.random() * 5e18
    };

    this.freeEnergy = 1e28 + Math.random() * 1e29;
    this.instabilityIndex = 0.05 + Math.random() * 0.1;
    this.cmeProbability = 0.01;
    this.cmeTriggered = false;
    this.energyAccumulationRate = 0;
    this.reconnectionEvents = [];
    this.lastEnergyDelta = 0;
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
      await this.sleep(50);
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
    const progress = this.currentIteration / this.totalIterations;
    const B = this.config.magneticFieldStrength;
    const A = this.config.activeRegionArea;

    this.energyAccumulationRate = this.calculateEnergyAccumulationRate(progress, B, A);

    const shearingStress = this.calculateShearingStress(progress);
    const fluxRopeTwist = this.calculateFluxRopeTwist(progress);
    const reconnectionEnergy = this.simulateMagneticReconnection(progress);

    this.lastEnergyDelta = this.energyAccumulationRate + shearingStress + reconnectionEnergy;
    this.freeEnergy += this.lastEnergyDelta;

    if (this.freeEnergy < 0) {
      this.freeEnergy = 1e26;
    }

    this.instabilityIndex = this.calculateInstabilityIndex(progress, fluxRopeTwist);

    this.cmeProbability = this.calculateCMEProbability(progress, this.instabilityIndex, this.freeEnergy);

    if (!this.cmeTriggered && this.instabilityIndex > 0.85 && Math.random() < 0.08) {
      this.cmeTriggered = true;
      this.cmeProbability = Math.max(this.cmeProbability, 0.7 + Math.random() * 0.25);
      this.freeEnergy *= (0.4 + Math.random() * 0.2);
    }

    if (this.cmeTriggered && progress > 0.5) {
      this.freeEnergy *= (0.97 + Math.random() * 0.02);
    }

    this.reconnectionEvents.push(this.lastEnergyDelta);
    if (this.reconnectionEvents.length > 20) {
      this.reconnectionEvents.shift();
    }

    return {
      iteration: this.currentIteration + 1,
      freeEnergy: this.freeEnergy,
      instabilityIndex: this.instabilityIndex,
      cmeProbability: this.cmeProbability,
      timestamp: new Date()
    };
  }

  private calculateEnergyAccumulationRate(progress: number, B: number, A: number): number {
    const baseRate = (B * B / (8 * Math.PI)) * A * 1e-10;

    const photosphericDriving = baseRate * (0.5 + 0.5 * Math.sin(progress * Math.PI * 2));

    const differentialRotation = baseRate * 0.3 * Math.sin(progress * Math.PI);

    const decayFactor = 1 - 0.1 * progress;

    return (photosphericDriving + differentialRotation) * decayFactor * (0.9 + Math.random() * 0.2);
  }

  private calculateShearingStress(progress: number): number {
    const shearRate = 1e28 * Math.sin(progress * Math.PI * 3) * (0.8 + Math.random() * 0.4);

    if (progress > 0.3 && progress < 0.7) {
      return shearRate * 1.5;
    }
    return shearRate;
  }

  private calculateFluxRopeTwist(progress: number): number {
    const baseTwist = 0.1 + progress * 0.6;
    const helicityInjection = 0.1 * Math.sin(progress * Math.PI * 4) * Math.random();
    return Math.min(1.0, baseTwist + helicityInjection);
  }

  private simulateMagneticReconnection(progress: number): number {
    if (progress < 0.2) return 0;

    const reconnectionProbability = 0.02 + progress * 0.06;

    if (Math.random() < reconnectionProbability) {
      const energyRelease = this.freeEnergy * (0.01 + Math.random() * 0.03);
      this.freeEnergy -= energyRelease;
      return -energyRelease;
    }

    return 0;
  }

  private calculateInstabilityIndex(progress: number, twist: number): number {
    const torusInstability = twist * (0.3 + progress * 0.7);

    const kinkInstability = twist > 0.6 ? (twist - 0.6) * 2.5 : 0;

    const externalFieldDecay = progress > 0.4 ? (progress - 0.4) * 0.5 : 0;

    const noise = (Math.random() - 0.5) * 0.05;

    return Math.min(0.99, Math.max(0, torusInstability + kinkInstability + externalFieldDecay + noise));
  }

  private calculateCMEProbability(progress: number, instability: number, energy: number): number {
    const threshold = this.config.freeEnergyThreshold;
    const energyRatio = energy / threshold;

    const energyFactor = energyRatio > 0.5 ? Math.pow((energyRatio - 0.5) * 2, 1.5) : 0;

    const instabilityFactor = instability > 0.6 ? Math.pow((instability - 0.6) / 0.4, 2) : 0;

    const progressFactor = Math.pow(progress, 0.8);

    const baseProbability = (energyFactor * 0.4 + instabilityFactor * 0.5 + progressFactor * 0.1);

    return Math.min(0.99, Math.max(0, baseProbability * (0.85 + Math.random() * 0.3)));
  }

  private checkNumericalExplosion(data: SimulationIterationData): boolean {
    if (!isFinite(data.freeEnergy)) return true;
    if (isNaN(data.freeEnergy)) return true;
    if (data.freeEnergy > 1e36) return true;
    if (data.freeEnergy < -1e34) return true;

    if (this.lastEnergyDelta > this.freeEnergy * 10 && this.currentIteration > 5) {
      return true;
    }

    const recentDeltas = this.reconnectionEvents.slice(-5);
    if (recentDeltas.length >= 5) {
      const allIncreasing = recentDeltas.every(d => d > 0);
      const avgDelta = recentDeltas.reduce((a, b) => a + b, 0) / recentDeltas.length;
      if (allIncreasing && avgDelta > this.freeEnergy * 0.5) {
        return true;
      }
    }

    return false;
  }

  async validateData(): Promise<{ valid: boolean; message?: string }> {
    await this.sleep(500);

    const checks = [
      { name: '磁场数据完整性', pass: Math.random() > 0.02 },
      { name: '日冕图像时间连续性', pass: Math.random() > 0.03 },
      { name: '数据格式校验', pass: Math.random() > 0.01 },
      { name: '活动区边界识别', pass: Math.random() > 0.02 }
    ];

    const failed = checks.find(c => !c.pass);
    if (failed) {
      return { valid: false, message: `${failed.name}校验失败` };
    }

    return { valid: true, message: '数据校验通过' };
  }

  async initializeModel(): Promise<{ success: boolean; message?: string }> {
    await this.sleep(800);

    this.energyAccumulationRate = (this.config.magneticFieldStrength ** 2 / (8 * Math.PI)) * this.config.activeRegionArea * 1e-10;
    this.freeEnergy = 1e28 + Math.random() * 1e29;
    this.instabilityIndex = 0.05 + Math.random() * 0.1;
    this.cmeProbability = 0.01;
    this.cmeTriggered = false;
    this.reconnectionEvents = [];

    return { success: true, message: 'MHD模型初始化完成，磁场位形已构建' };
  }

  generateSimulationResult() {
    const flareCurve = this.generateFlareIntensityCurve();
    const kpPrediction = this.generateKpPrediction();
    const dstPrediction = this.generateDstPrediction();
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

  private generateFlareIntensityCurve(): number[] {
    const curve: number[] = [];
    const peakTime = 8 + Math.random() * 8;
    const peakIntensity = 1e-4 + Math.random() * 1e-3;

    for (let i = 0; i < 24; i++) {
      const t = i;
      let intensity: number;

      if (t < peakTime - 3) {
        intensity = peakIntensity * 0.01 * Math.exp(0.5 * (t - peakTime + 3));
      } else if (t < peakTime) {
        intensity = peakIntensity * 0.1 * Math.exp(2 * (t - peakTime + 3));
      } else if (t < peakTime + 2) {
        intensity = peakIntensity * Math.exp(-0.5 * (t - peakTime));
      } else {
        intensity = peakIntensity * Math.exp(-0.3 * (t - peakTime));
      }

      intensity *= (0.9 + Math.random() * 0.2);
      curve.push(Math.max(0, intensity));
    }

    return curve;
  }

  private generateKpPrediction(): number[] {
    const prediction: number[] = [];
    let kp = 2 + Math.random();

    for (let i = 0; i < 24; i++) {
      if (i < 6) {
        kp += 0.3 + Math.random() * 0.2;
      } else if (i < 12) {
        kp += (Math.random() > 0.5 ? 0.5 : -0.2) + Math.random() * 0.3;
      } else if (i < 18) {
        kp -= 0.3 + Math.random() * 0.2;
      } else {
        kp -= 0.1 + Math.random() * 0.1;
      }

      kp = Math.max(0, Math.min(9, kp));
      prediction.push(Math.round(kp * 10) / 10);
    }

    return prediction;
  }

  private generateDstPrediction(): number[] {
    const prediction: number[] = [];
    let dst = -10 - Math.random() * 20;
    const minTime = 12 + Math.random() * 6;
    const minDst = -80 - Math.random() * 120;

    for (let i = 0; i < 24; i++) {
      if (i < minTime) {
        dst += (minDst - dst) * 0.15 * (1 + Math.random() * 0.3);
      } else {
        dst += (20 - dst) * 0.08 * (1 + Math.random() * 0.2);
      }

      prediction.push(Math.round(dst));
    }

    return prediction;
  }

  private generateCME3DData() {
    const direction = {
      x: 0.8 + Math.random() * 0.4,
      y: (Math.random() - 0.5) * 0.6,
      z: (Math.random() - 0.5) * 0.4
    };
    const dirMag = Math.sqrt(direction.x ** 2 + direction.y ** 2 + direction.z ** 2);
    direction.x /= dirMag;
    direction.y /= dirMag;
    direction.z /= dirMag;

    const speed = 400 + Math.random() * 1200;
    const angularWidth = 30 + Math.random() * 60;
    const earthDistance = 1.0;
    const arrivalHours = earthDistance * 1.5e8 / (speed * 1e5 / 3600);

    const points = [];
    const halfAngle = (angularWidth / 2) * Math.PI / 180;

    for (let phi = -halfAngle; phi <= halfAngle; phi += halfAngle / 8) {
      for (let theta = -halfAngle; theta <= halfAngle; theta += halfAngle / 8) {
        const r = 1 + 0.3 * Math.random();
        const cosP = Math.cos(phi);
        const cosT = Math.cos(theta);

        const perpX = -direction.z * Math.sin(theta) + direction.y * Math.sin(phi) * cosT;
        const perpY = direction.z * Math.sin(phi) * cosT - direction.x * Math.sin(theta);
        const perpZ = direction.x * Math.sin(theta) * cosP - direction.y * Math.sin(phi) * cosT;

        points.push({
          x: direction.x * r * cosP * cosT + perpX * 0.1,
          y: direction.y * r * cosP * cosT + perpY * 0.1,
          z: direction.z * r * cosP * cosT + perpZ * 0.1,
          density: 0.3 + 0.7 * Math.exp(-2 * (phi ** 2 + theta ** 2) / (halfAngle ** 2)),
          velocity: speed * (0.8 + 0.4 * Math.cos(phi) * Math.cos(theta))
        });
      }
    }

    return {
      points,
      origin: { x: 0, y: 0, z: 0 },
      propagationDirection: direction,
      speed: Math.round(speed),
      angularWidth: Math.round(angularWidth),
      estimatedArrivalHours: Math.round(arrivalHours * 10) / 10,
      isHaloCME: angularWidth > 60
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
