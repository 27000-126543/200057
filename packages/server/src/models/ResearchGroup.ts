import mongoose, { Schema, Document } from 'mongoose';

export interface IResearchGroup extends Document {
  name: string;
  description?: string;
  chiefScientist?: string;
  chiefScientistEmail?: string;
  isSuspended: boolean;
  suspensionReason?: string;
  suspensionTime?: Date;
  numericalExplosionCount: number;
  lastExplosionTime?: Date;
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  members: string[];
  createdAt: Date;
  updatedAt: Date;
}

const ResearchGroupSchema = new Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  description: String,
  chiefScientist: String,
  chiefScientistEmail: String,
  isSuspended: {
    type: Boolean,
    default: false
  },
  suspensionReason: String,
  suspensionTime: Date,
  numericalExplosionCount: {
    type: Number,
    default: 0
  },
  lastExplosionTime: Date,
  totalTasks: {
    type: Number,
    default: 0
  },
  completedTasks: {
    type: Number,
    default: 0
  },
  failedTasks: {
    type: Number,
    default: 0
  },
  members: [String]
}, {
  timestamps: true
});

ResearchGroupSchema.index({ name: 1 });
ResearchGroupSchema.index({ isSuspended: 1 });

export default mongoose.model<IResearchGroup>('ResearchGroup', ResearchGroupSchema);
