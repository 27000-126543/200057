import mongoose, { Schema, Document } from 'mongoose';
import { AlertLevel, AlertType, AlertStatus, GeomagneticPrediction, SatelliteAdvice } from '../types';

export interface IAlert extends Document {
  taskId: mongoose.Types.ObjectId;
  taskNo: string;
  alertLevel: AlertLevel;
  alertType: AlertType;
  threshold: number;
  currentValue: number;
  status: AlertStatus;
  reviewerId?: mongoose.Types.ObjectId;
  reviewerName?: string;
  reviewComment?: string;
  reviewTime?: Date;
  geomagneticPrediction?: GeomagneticPrediction;
  satelliteAdvice?: SatelliteAdvice;
  approverId?: mongoose.Types.ObjectId;
  approverName?: string;
  approvalTime?: Date;
  broadcastTime?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const GeomagneticPredictionSchema = new Schema({
  kpIndex: { type: Number, required: true },
  dstIndex: { type: Number, required: true },
  auroralElectrojet: { type: Number, required: true },
  stormLevel: {
    type: String,
    enum: ['MINOR', 'MODERATE', 'STRONG', 'SEVERE', 'EXTREME'],
    required: true
  },
  estimatedArrivalTime: { type: Date, required: true },
  durationHours: { type: Number, required: true }
});

const SatelliteAdviceSchema = new Schema({
  orbitAdjustment: { type: Boolean, required: true },
  communicationMode: {
    type: String,
    enum: ['NORMAL', 'SAFE', 'SHUTDOWN'],
    required: true
  },
  powerManagement: { type: String, required: true },
  additionalMeasures: [String]
});

const AlertSchema = new Schema({
  taskId: {
    type: Schema.Types.ObjectId,
    ref: 'SimulationTask',
    required: true
  },
  taskNo: {
    type: String,
    required: true
  },
  alertLevel: {
    type: String,
    enum: Object.values(AlertLevel),
    required: true
  },
  alertType: {
    type: String,
    enum: Object.values(AlertType),
    required: true
  },
  threshold: {
    type: Number,
    required: true
  },
  currentValue: {
    type: Number,
    required: true
  },
  status: {
    type: String,
    enum: Object.values(AlertStatus),
    default: AlertStatus.PENDING
  },
  reviewerId: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewerName: String,
  reviewComment: String,
  reviewTime: Date,
  geomagneticPrediction: GeomagneticPredictionSchema,
  satelliteAdvice: SatelliteAdviceSchema,
  approverId: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  approverName: String,
  approvalTime: Date,
  broadcastTime: Date
}, {
  timestamps: true
});

AlertSchema.index({ taskId: 1 });
AlertSchema.index({ status: 1 });
AlertSchema.index({ alertLevel: 1 });
AlertSchema.index({ createdAt: -1 });

export default mongoose.model<IAlert>('Alert', AlertSchema);
