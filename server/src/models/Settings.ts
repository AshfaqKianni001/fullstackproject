import mongoose, { Schema, type Document } from 'mongoose';

export interface ISettings extends Document {
  key: string;
  minAttendanceThreshold: number;
  instituteName: string;
  updatedAt: Date;
}

const settingsSchema = new Schema<ISettings>(
  {
    key: {
      type: String,
      default: 'global',
      unique: true,
    },
    minAttendanceThreshold: {
      type: Number,
      default: 75,
      min: 0,
      max: 100,
    },
    instituteName: {
      type: String,
      default: 'CampusPulse Institute',
      trim: true,
      maxlength: 120,
    },
  },
  { timestamps: true }
);

export const Settings = mongoose.model<ISettings>('Settings', settingsSchema);
