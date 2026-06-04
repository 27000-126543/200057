import Alert from '../models/Alert';
import SimulationTask from '../models/SimulationTask';
import { AlertLevel, AlertType, AlertStatus, GeomagneticPrediction, SatelliteAdvice } from '../types';
import dotenv from 'dotenv';

dotenv.config();

export class AlertService {
  private static thresholds = {
    freeEnergy: {
      level1: parseFloat(process.env.FREE_ENERGY_THRESHOLD_LEVEL1 || '0.8'),
      level2: parseFloat(process.env.FREE_ENERGY_THRESHOLD_LEVEL2 || '0.9'),
      level3: parseFloat(process.env.FREE_ENERGY_THRESHOLD_LEVEL3 || '0.95')
    },
    instability: parseFloat(process.env.INSTABILITY_THRESHOLD || '0.8')
  };

  static async checkAndCreateAlerts(
    taskId: string,
    taskNo: string,
    freeEnergy: number,
    freeEnergyThreshold: number,
    instabilityIndex: number,
    cmeProbability: number
  ): Promise<any[]> {
    const createdAlerts: any[] = [];
    const energyRatio = freeEnergy / freeEnergyThreshold;

    if (energyRatio >= this.thresholds.freeEnergy.level3) {
      const alert = await this.createAlert(
        taskId,
        taskNo,
        AlertLevel.LEVEL3,
        AlertType.FREE_ENERGY,
        this.thresholds.freeEnergy.level3 * freeEnergyThreshold,
        freeEnergy
      );
      createdAlerts.push(alert);
    } else if (energyRatio >= this.thresholds.freeEnergy.level2) {
      const existingAlert = await Alert.findOne({
        taskId,
        alertType: AlertType.FREE_ENERGY,
        alertLevel: { $in: [AlertLevel.LEVEL2, AlertLevel.LEVEL3] },
        status: { $in: [AlertStatus.PENDING, AlertStatus.REVIEWED] }
      });
      
      if (!existingAlert) {
        const alert = await this.createAlert(
          taskId,
          taskNo,
          AlertLevel.LEVEL2,
          AlertType.FREE_ENERGY,
          this.thresholds.freeEnergy.level2 * freeEnergyThreshold,
          freeEnergy
        );
        createdAlerts.push(alert);
      }
    } else if (energyRatio >= this.thresholds.freeEnergy.level1) {
      const existingAlert = await Alert.findOne({
        taskId,
        alertType: AlertType.FREE_ENERGY,
        status: { $in: [AlertStatus.PENDING, AlertStatus.REVIEWED] }
      });
      
      if (!existingAlert) {
        const alert = await this.createAlert(
          taskId,
          taskNo,
          AlertLevel.LEVEL1,
          AlertType.FREE_ENERGY,
          this.thresholds.freeEnergy.level1 * freeEnergyThreshold,
          freeEnergy
        );
        createdAlerts.push(alert);
      }
    }

    if (instabilityIndex >= this.thresholds.instability) {
      const existingAlert = await Alert.findOne({
        taskId,
        alertType: AlertType.INSTABILITY,
        status: { $in: [AlertStatus.PENDING, AlertStatus.REVIEWED] }
      });
      
      if (!existingAlert) {
        const level = instabilityIndex >= 0.95 ? AlertLevel.LEVEL3 : 
                      instabilityIndex >= 0.9 ? AlertLevel.LEVEL2 : AlertLevel.LEVEL1;
        const alert = await this.createAlert(
          taskId,
          taskNo,
          level,
          AlertType.INSTABILITY,
          this.thresholds.instability,
          instabilityIndex
        );
        createdAlerts.push(alert);
      }
    }

    if (cmeProbability >= 0.8) {
      const existingAlert = await Alert.findOne({
        taskId,
        alertType: AlertType.CME_PROBABILITY,
        status: { $in: [AlertStatus.PENDING, AlertStatus.REVIEWED] }
      });
      
      if (!existingAlert) {
        const level = cmeProbability >= 0.95 ? AlertLevel.LEVEL3 : 
                      cmeProbability >= 0.9 ? AlertLevel.LEVEL2 : AlertLevel.LEVEL1;
        const alert = await this.createAlert(
          taskId,
          taskNo,
          level,
          AlertType.CME_PROBABILITY,
          0.8,
          cmeProbability
        );
        createdAlerts.push(alert);
      }
    }

    return createdAlerts;
  }

  private static async createAlert(
    taskId: string,
    taskNo: string,
    alertLevel: AlertLevel,
    alertType: AlertType,
    threshold: number,
    currentValue: number
  ): Promise<any> {
    const alert = new Alert({
      taskId,
      taskNo,
      alertLevel,
      alertType,
      threshold,
      currentValue,
      status: AlertStatus.PENDING
    });
    
    await alert.save();
    return alert;
  }

  static async reviewAlert(
    alertId: string,
    reviewerId: string,
    reviewerName: string,
    comment: string,
    geomagneticPrediction?: GeomagneticPrediction,
    satelliteAdvice?: SatelliteAdvice
  ): Promise<any> {
    const alert = await Alert.findById(alertId);
    if (!alert) {
      throw new Error('预警不存在');
    }

    alert.reviewerId = reviewerId as any;
    alert.reviewerName = reviewerName;
    alert.reviewComment = comment;
    alert.reviewTime = new Date();
    alert.status = AlertStatus.REVIEWED;
    
    if (geomagneticPrediction) {
      alert.geomagneticPrediction = geomagneticPrediction;
    }
    if (satelliteAdvice) {
      alert.satelliteAdvice = satelliteAdvice;
    }

    await alert.save();
    return alert;
  }

  static async approveAlert(
    alertId: string,
    approverId: string,
    approverName: string
  ): Promise<any> {
    const alert = await Alert.findById(alertId);
    if (!alert) {
      throw new Error('预警不存在');
    }

    alert.approverId = approverId as any;
    alert.approverName = approverName;
    alert.approvalTime = new Date();
    alert.status = AlertStatus.APPROVED;
    alert.broadcastTime = new Date();

    await alert.save();
    return alert;
  }

  static async rejectAlert(
    alertId: string,
    reviewerId: string,
    reviewerName: string,
    comment: string
  ): Promise<any> {
    const alert = await Alert.findById(alertId);
    if (!alert) {
      throw new Error('预警不存在');
    }

    alert.reviewerId = reviewerId as any;
    alert.reviewerName = reviewerName;
    alert.reviewComment = comment;
    alert.reviewTime = new Date();
    alert.status = AlertStatus.REJECTED;

    await alert.save();
    return alert;
  }

  static async getActiveAlerts(): Promise<any[]> {
    return Alert.find({
      status: { $in: [AlertStatus.PENDING, AlertStatus.REVIEWED] }
    }).sort({ createdAt: -1 });
  }

  static async getAlertById(alertId: string): Promise<any> {
    return Alert.findById(alertId);
  }

  static async getAlertsByTaskId(taskId: string): Promise<any[]> {
    return Alert.find({ taskId }).sort({ createdAt: -1 });
  }

  static async getAlertHistory(filters: any = {}): Promise<any[]> {
    const query: any = {};
    
    if (filters.alertLevel) {
      query.alertLevel = filters.alertLevel;
    }
    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.startDate && filters.endDate) {
      query.createdAt = {
        $gte: new Date(filters.startDate),
        $lte: new Date(filters.endDate)
      };
    }

    return Alert.find(query).sort({ createdAt: -1 }).limit(100);
  }

  static generateGeomagneticPrediction(
    cmeProbability: number,
    cmeVelocity: number
  ): GeomagneticPrediction {
    const baseKp = 4 + cmeProbability * 5;
    const kpIndex = Math.min(9, baseKp + Math.random() * 2);
    const dstIndex = -20 - cmeProbability * 300 - Math.random() * 50;
    const aeIndex = 100 + cmeProbability * 1500;
    
    let stormLevel: GeomagneticPrediction['stormLevel'] = 'MINOR';
    if (kpIndex >= 8) stormLevel = 'EXTREME';
    else if (kpIndex >= 7) stormLevel = 'SEVERE';
    else if (kpIndex >= 6) stormLevel = 'STRONG';
    else if (kpIndex >= 5) stormLevel = 'MODERATE';

    const travelTime = 150000000 / (cmeVelocity * 3600);
    const estimatedArrivalTime = new Date();
    estimatedArrivalTime.setHours(estimatedArrivalTime.getHours() + travelTime);

    return {
      kpIndex: Math.round(kpIndex * 10) / 10,
      dstIndex: Math.round(dstIndex),
      auroralElectrojet: Math.round(aeIndex),
      stormLevel,
      estimatedArrivalTime,
      durationHours: Math.round(24 + Math.random() * 24)
    };
  }

  static generateSatelliteAdvice(stormLevel: string): SatelliteAdvice {
    const adviceMap: Record<string, SatelliteAdvice> = {
      MINOR: {
        orbitAdjustment: false,
        communicationMode: 'NORMAL',
        powerManagement: '正常供电',
        additionalMeasures: ['增加状态监测频率']
      },
      MODERATE: {
        orbitAdjustment: false,
        communicationMode: 'SAFE',
        powerManagement: '节能模式',
        additionalMeasures: ['准备轨道调整预案', '增加数据备份频率']
      },
      STRONG: {
        orbitAdjustment: true,
        communicationMode: 'SAFE',
        powerManagement: '关键设备优先供电',
        additionalMeasures: ['执行轨道提升', '暂停非关键任务', '启动应急通信']
      },
      SEVERE: {
        orbitAdjustment: true,
        communicationMode: 'SHUTDOWN',
        powerManagement: '最小功耗模式',
        additionalMeasures: ['紧急轨道提升', '关闭所有非必要载荷', '启动地面站备份']
      },
      EXTREME: {
        orbitAdjustment: true,
        communicationMode: 'SHUTDOWN',
        powerManagement: '安全模式',
        additionalMeasures: ['最大程度轨道提升', '载荷全部关闭', '启动最高级别应急响应']
      }
    };

    return adviceMap[stormLevel] || adviceMap.MINOR;
  }
}
