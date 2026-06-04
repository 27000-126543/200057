export enum TaskStatus {
  PENDING_SUBMIT = 'PENDING_SUBMIT',
  DATA_VALIDATION = 'DATA_VALIDATION',
  MODEL_INIT = 'MODEL_INIT',
  ITERATING = 'ITERATING',
  ANALYSIS_DONE = 'ANALYSIS_DONE',
  ERROR_ROLLBACK = 'ERROR_ROLLBACK',
  PAUSED = 'PAUSED'
}

export enum AlertLevel {
  LEVEL1 = 'LEVEL1',
  LEVEL2 = 'LEVEL2',
  LEVEL3 = 'LEVEL3'
}

export enum AlertType {
  FREE_ENERGY = 'FREE_ENERGY',
  INSTABILITY = 'INSTABILITY',
  CME_PROBABILITY = 'CME_PROBABILITY'
}

export enum AlertStatus {
  PENDING = 'PENDING',
  REVIEWED = 'REVIEWED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED'
}

export interface StatusRecord {
  status: TaskStatus;
  timestamp: string;
  note?: string;
}

export interface FileReference {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  uploadedAt: string;
}

export interface SimulationTask {
  _id: string;
  taskNo: string;
  taskName: string;
  researchGroup: string;
  status: TaskStatus;
  activeRegionId: string;
  observationDate: string;
  magneticFieldData?: FileReference;
  coronaImages: FileReference[];
  statusHistory: StatusRecord[];
  currentIteration: number;
  totalIterations: number;
  freeEnergy: number;
  freeEnergyThreshold: number;
  cmeProbability: number;
  instabilityIndex: number;
  flareIntensity: number;
  createdBy: {
    id: string;
    username: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
  approvals: Array<{
    level: string;
    approverId?: string;
    approverName?: string;
    status: string;
    comments?: string;
    approvedAt?: string;
  }>;
  isPublished: boolean;
  numericalExplosionCount: number;
  simulationResult?: {
    flareIntensityCurve: number[];
    cme3dData: any;
    geomagneticIndices: {
      kpPrediction: number[];
      dstPrediction: number[];
    };
  };
}

export interface Alert {
  _id: string;
  taskId: string;
  taskNo: string;
  alertLevel: AlertLevel;
  alertType: AlertType;
  threshold: number;
  currentValue: number;
  status: AlertStatus;
  reviewerId?: string;
  reviewerName?: string;
  reviewComment?: string;
  reviewTime?: string;
  geomagneticPrediction?: GeomagneticPrediction;
  satelliteAdvice?: SatelliteAdvice;
  approverId?: string;
  approverName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GeomagneticPrediction {
  kpIndex: number;
  dstIndex: number;
  auroralElectrojet: number;
  stormLevel: 'MINOR' | 'MODERATE' | 'STRONG' | 'SEVERE' | 'EXTREME';
  estimatedArrivalTime: string;
  durationHours: number;
}

export interface SatelliteAdvice {
  orbitAdjustment: boolean;
  communicationMode: 'NORMAL' | 'SAFE' | 'SHUTDOWN';
  powerManagement: string;
  additionalMeasures: string[];
}

export interface DashboardStats {
  completionRate: number;
  avgResponseTime: number;
  predictionAccuracy: number;
  totalTasks: number;
  completedTasks: number;
  activeAlerts: number;
}

export interface ResearchGroup {
  _id: string;
  name: string;
  description?: string;
  chiefScientist?: string;
  chiefScientistEmail?: string;
  isSuspended: boolean;
  numericalExplosionCount: number;
  totalTasks: number;
  completedTasks: number;
}

export interface Recommendation {
  observationBands: string[];
  imagingFrequency: number;
  confidence: number;
  reasoning: string;
}
