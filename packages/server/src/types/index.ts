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

export enum ApprovalLevel {
  EXPERT = 'EXPERT',
  CENTER = 'CENTER'
}

export enum ApprovalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED'
}

export enum UserRole {
  FORECASTER = 'FORECASTER',
  EXPERT = 'EXPERT',
  COMMANDER = 'COMMANDER',
  ADMIN = 'ADMIN',
  RESEARCHER = 'RESEARCHER'
}

export interface StatusRecord {
  status: TaskStatus;
  timestamp: Date;
  note?: string;
}

export interface FileReference {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string;
  uploadedAt: Date;
}

export interface UserReference {
  id: string;
  username: string;
  email: string;
}

export interface GeomagneticPrediction {
  kpIndex: number;
  dstIndex: number;
  auroralElectrojet: number;
  stormLevel: 'MINOR' | 'MODERATE' | 'STRONG' | 'SEVERE' | 'EXTREME';
  estimatedArrivalTime: Date;
  durationHours: number;
}

export interface SatelliteAdvice {
  orbitAdjustment: boolean;
  communicationMode: 'NORMAL' | 'SAFE' | 'SHUTDOWN';
  powerManagement: string;
  additionalMeasures: string[];
}

export interface SimulationIterationData {
  iteration: number;
  freeEnergy: number;
  instabilityIndex: number;
  cmeProbability: number;
  timestamp: Date;
}

export interface SimulationResult {
  flareIntensityCurve: number[];
  cme3dData: any;
  geomagneticIndices: {
    kpPrediction: number[];
    dstPrediction: number[];
    timeline: Date[];
  };
}

export interface Recommendation {
  observationBands: string[];
  imagingFrequency: number;
  confidence: number;
  reasoning: string;
}

export interface DashboardStats {
  completionRate: number;
  avgResponseTime: number;
  predictionAccuracy: number;
  totalTasks: number;
  completedTasks: number;
  activeAlerts: number;
}

export interface ResearchGroupStatus {
  name: string;
  activeTasks: number;
  completedTasks: number;
  isSuspended: boolean;
  numericalExplosionCount: number;
  lastExplosionTime?: Date;
}
