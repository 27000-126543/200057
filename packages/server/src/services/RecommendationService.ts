import SimulationTask from '../models/SimulationTask';
import { Recommendation } from '../types';

const OBSERVATION_BANDS = [
  { id: '94', name: '94Å', description: '高温日冕 (7MK)' },
  { id: '131', name: '131Å', description: '耀斑加热 (10MK)' },
  { id: '171', name: '171Å', description: '宁静日冕 (0.6MK)' },
  { id: '193', name: '193Å', description: '日冕物质抛射 (1.5MK)' },
  { id: '211', name: '211Å', description: '活动区上方 (1.2MK)' },
  { id: '304', name: '304Å', description: '色球层 (0.05MK)' },
  { id: '335', name: '335Å', description: '活动区 (2.5MK)' },
  { id: '1600', name: '1600Å', description: '过渡区/光球' },
  { id: '1700', name: '1700Å', description: '温度极小区' },
  { id: '4500', name: '4500Å', description: '可见光连续谱' },
  { id: 'HMI', name: 'HMI', description: '磁场观测' }
];

export class RecommendationService {
  static async getRecommendations(activeRegionId?: string): Promise<Recommendation> {
    const solarCyclePhase = await this.analyzeSolarCyclePhase();
    const activityLevel = await this.estimateActivityLevel(activeRegionId);
    const historicalData = await this.getHistoricalPatterns(activeRegionId);
    
    const recommendedBands = this.selectOptimalBands(solarCyclePhase, activityLevel, historicalData);
    const imagingFrequency = this.calculateOptimalFrequency(activityLevel, historicalData);
    
    return {
      observationBands: recommendedBands,
      imagingFrequency,
      confidence: this.calculateConfidence(historicalData),
      reasoning: this.generateReasoning(solarCyclePhase, activityLevel, recommendedBands, imagingFrequency)
    };
  }

  private static async analyzeSolarCyclePhase(): Promise<string> {
    const currentDate = new Date();
    const cycleStartYear = 2019;
    const yearsIntoCycle = (currentDate.getFullYear() - cycleStartYear) + currentDate.getMonth() / 12;
    const cyclePhase = yearsIntoCycle % 11;
    
    if (cyclePhase < 2) return 'rising';
    if (cyclePhase < 4) return 'solar_maximum';
    if (cyclePhase < 7) return 'declining';
    return 'solar_minimum';
  }

  private static async estimateActivityLevel(activeRegionId?: string): Promise<number> {
    if (!activeRegionId) {
      return 0.5;
    }

    const recentTasks = await SimulationTask.find({
      activeRegionId,
      createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
    });

    if (recentTasks.length === 0) {
      return 0.5;
    }

    const avgFreeEnergy = recentTasks.reduce((sum, t) => sum + (t.freeEnergy || 0), 0) / recentTasks.length;
    const avgFlareIntensity = recentTasks.reduce((sum, t) => sum + (t.flareIntensity || 0), 0) / recentTasks.length;
    
    const normalizedEnergy = Math.min(1, avgFreeEnergy / 1e32);
    const normalizedFlare = Math.min(1, avgFlareIntensity * 1000);
    
    return (normalizedEnergy + normalizedFlare) / 2;
  }

  private static async getHistoricalPatterns(activeRegionId?: string): Promise<any> {
    const query: any = { status: 'ANALYSIS_DONE' };
    if (activeRegionId) {
      query.activeRegionId = activeRegionId;
    }

    const historicalTasks = await SimulationTask.find(query)
      .sort({ createdAt: -1 })
      .limit(50);

    const taskCount = historicalTasks.length;
    
    if (taskCount === 0) {
      return { count: 0, avgIterations: 100, successRate: 0.8, highEnergyEvents: 0.2 };
    }

    const successfulTasks = historicalTasks.filter(t => t.numericalExplosionCount === 0);
    const highEnergyTasks = historicalTasks.filter(t => (t.freeEnergy || 0) > 5e31);

    return {
      count: taskCount,
      avgIterations: historicalTasks.reduce((sum, t) => sum + t.totalIterations, 0) / taskCount,
      successRate: successfulTasks.length / taskCount,
      highEnergyRate: highEnergyTasks.length / taskCount
    };
  }

  private static selectOptimalBands(
    solarCyclePhase: string,
    activityLevel: number,
    historicalData: any
  ): string[] {
    const bands: string[] = ['HMI'];
    
    if (activityLevel > 0.7) {
      bands.push('131', '94', '335');
    }
    
    if (activityLevel > 0.5 || solarCyclePhase === 'solar_maximum') {
      bands.push('193', '211', '171');
    }
    
    if (solarCyclePhase === 'rising' || solarCyclePhase === 'declining') {
      bands.push('304');
    }
    
    if (historicalData.highEnergyRate > 0.3) {
      if (!bands.includes('131')) bands.push('131');
      if (!bands.includes('193')) bands.push('193');
    }
    
    if (bands.length < 5) {
      bands.push('1700');
    }
    
    return bands;
  }

  private static calculateOptimalFrequency(
    activityLevel: number,
    historicalData: any
  ): number {
    let baseFrequency = 12;
    
    if (activityLevel > 0.7) {
      baseFrequency = 1;
    } else if (activityLevel > 0.5) {
      baseFrequency = 3;
    } else if (activityLevel > 0.3) {
      baseFrequency = 6;
    }
    
    if (historicalData.highEnergyRate > 0.4) {
      baseFrequency = Math.max(1, baseFrequency / 2);
    }
    
    if (historicalData.successRate < 0.7) {
      baseFrequency = Math.min(24, baseFrequency * 1.5);
    }
    
    return Math.round(baseFrequency * 10) / 10;
  }

  private static calculateConfidence(historicalData: any): number {
    if (historicalData.count < 5) {
      return 0.5 + historicalData.count * 0.05;
    }
    return Math.min(0.95, 0.6 + historicalData.successRate * 0.3);
  }

  private static generateReasoning(
    solarCyclePhase: string,
    activityLevel: number,
    recommendedBands: string[],
    imagingFrequency: number
  ): string {
    const phaseNames: Record<string, string> = {
      rising: '上升期',
      solar_maximum: '太阳活动峰年',
      declining: '下降期',
      solar_minimum: '太阳活动谷年'
    };

    const activityDescriptions = [
      '低活动水平',
      '中低活动水平',
      '中等活动水平',
      '中高活动水平',
      '高活动水平'
    ];
    const activityIndex = Math.min(4, Math.floor(activityLevel * 5));

    const bandDetails = recommendedBands.map(id => {
      const band = OBSERVATION_BANDS.find(b => b.id === id);
      return band ? `${band.name}(${band.description})` : id;
    }).join('、');

    return `基于当前太阳周期${phaseNames[solarCyclePhase]}特征和${activityDescriptions[activityIndex]}，` +
           `推荐观测波段：${bandDetails}。` +
           `建议成像频率为每${imagingFrequency}分钟一次。` +
           `此配置在确保观测质量的同时优化了资源利用率。`;
  }

  static async getObservationBands(): Promise<any[]> {
    return OBSERVATION_BANDS;
  }
}
