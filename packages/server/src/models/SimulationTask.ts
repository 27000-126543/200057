import mongoose, { Schema, Document } from 'mongoose';
import { TaskStatus, StatusRecord, FileReference, UserReference } from '../types';

export interface ISimulationTask extends Document {
  taskNo: string;
  taskName: string;
  researchGroup: string;
  status: TaskStatus;
  activeRegionId: string;
  observationDate: Date;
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
  iterationData: Array<{
    iteration: number;
    freeEnergy: number;
    instabilityIndex: number;
    cmeProbability: number;
    timestamp: Date;
  }>;
  createdBy: UserReference;
  createdAt: Date;
  updatedAt: Date;
  approvals: Array<{
    level: string;
    approverId?: string;
    approverName?: string;
    status: string;
    comments?: string;
    approvedAt?: Date;
    createdAt: Date;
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
  addStatusRecord(status: TaskStatus, note?: string): void;
}

const StatusRecordSchema = new Schema({
  status: {
    type: String,
    enum: Object.values(TaskStatus),
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  note: String
});

const FileReferenceSchema = new Schema({
  id: { type: String, required: true },
  filename: { type: String, required: true },
  originalName: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  path: { type: String, required: true },
  uploadedAt: { type: Date, default: Date.now }
});

const UserReferenceSchema = new Schema({
  id: { type: String, required: true },
  username: { type: String, required: true },
  email: { type: String, required: true }
});

const IterationDataSchema = new Schema({
  iteration: { type: Number, required: true },
  freeEnergy: { type: Number, default: 0 },
  instabilityIndex: { type: Number, default: 0 },
  cmeProbability: { type: Number, default: 0 },
  timestamp: { type: Date, default: Date.now }
});

const ApprovalSchema = new Schema({
  level: {
    type: String,
    enum: ['EXPERT', 'CENTER'],
    required: true
  },
  approverId: String,
  approverName: String,
  status: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    default: 'PENDING'
  },
  comments: String,
  approvedAt: Date,
  createdAt: { type: Date, default: Date.now }
});

const SimulationTaskSchema = new Schema({
  taskNo: {
    type: String,
    required: true,
    unique: true
  },
  taskName: {
    type: String,
    required: true,
    trim: true
  },
  researchGroup: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: Object.values(TaskStatus),
    default: TaskStatus.PENDING_SUBMIT
  },
  activeRegionId: {
    type: String,
    required: true
  },
  observationDate: {
    type: Date,
    required: true
  },
  magneticFieldData: FileReferenceSchema,
  coronaImages: [FileReferenceSchema],
  statusHistory: [StatusRecordSchema],
  currentIteration: {
    type: Number,
    default: 0
  },
  totalIterations: {
    type: Number,
    default: 100
  },
  freeEnergy: {
    type: Number,
    default: 0
  },
  freeEnergyThreshold: {
    type: Number,
    default: 1e32
  },
  cmeProbability: {
    type: Number,
    default: 0,
    min: 0,
    max: 1
  },
  instabilityIndex: {
    type: Number,
    default: 0,
    min: 0,
    max: 1
  },
  flareIntensity: {
    type: Number,
    default: 0
  },
  iterationData: [IterationDataSchema],
  createdBy: {
    type: UserReferenceSchema,
    required: true
  },
  approvals: [ApprovalSchema],
  isPublished: {
    type: Boolean,
    default: false
  },
  numericalExplosionCount: {
    type: Number,
    default: 0
  },
  simulationResult: {
    flareIntensityCurve: [Number],
    cme3dData: Schema.Types.Mixed,
    geomagneticIndices: {
      kpPrediction: [Number],
      dstPrediction: [Number]
    }
  }
}, {
  timestamps: true
});

SimulationTaskSchema.methods.addStatusRecord = function(status: TaskStatus, note?: string) {
  this.statusHistory.push({
    status,
    timestamp: new Date(),
    note
  });
  this.status = status;
};

SimulationTaskSchema.pre('save', function(next) {
  if (this.isNew && this.statusHistory.length === 0) {
    this.statusHistory.push({
      status: TaskStatus.PENDING_SUBMIT,
      timestamp: new Date(),
      note: '任务创建'
    });
  }
  next();
});

export default mongoose.model<ISimulationTask>('SimulationTask', SimulationTaskSchema);
