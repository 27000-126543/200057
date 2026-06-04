import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';
import { UserRole } from '../types';

export interface IUser extends Document {
  username: string;
  email: string;
  password: string;
  fullName: string;
  role: UserRole;
  researchGroup?: string;
  isOnDuty: boolean;
  phone?: string;
  notificationPreferences: {
    email: boolean;
    sms: boolean;
    push: boolean;
    alertLevels: string[];
  };
  lastLogin?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const UserSchema = new Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true,
    select: false
  },
  fullName: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: Object.values(UserRole),
    required: true
  },
  researchGroup: String,
  isOnDuty: {
    type: Boolean,
    default: false
  },
  phone: String,
  notificationPreferences: {
    email: { type: Boolean, default: true },
    sms: { type: Boolean, default: false },
    push: { type: Boolean, default: true },
    alertLevels: {
      type: [String],
      default: ['LEVEL1', 'LEVEL2', 'LEVEL3']
    }
  },
  lastLogin: Date
}, {
  timestamps: true
});

UserSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error: any) {
    next(error);
  }
});

UserSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

UserSchema.index({ role: 1 });
UserSchema.index({ isOnDuty: 1 });
UserSchema.index({ researchGroup: 1 });

export default mongoose.model<IUser>('User', UserSchema);
