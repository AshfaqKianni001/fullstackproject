import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { AttendanceStatus } from './StudentAttendance.ts';

export interface ITeacherAttendance extends Document {
  teacherId: Types.ObjectId;
  date: string; // Normalized YYYY-MM-DD format
  checkIn?: string; // HH:mm
  checkOut?: string; // HH:mm
  status: AttendanceStatus;
  remarks?: string;
  markedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const teacherAttendanceSchema = new Schema<ITeacherAttendance>(
  {
    teacherId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'],
      index: true,
    },
    checkIn: {
      type: String,
      trim: true,
    },
    checkOut: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'late', 'leave'],
      required: true,
      default: 'present',
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    markedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

// Unique compound index prevents duplicate teacher attendance for the same date
teacherAttendanceSchema.index({ teacherId: 1, date: 1 }, { unique: true });

export const TeacherAttendance = mongoose.model<ITeacherAttendance>(
  'TeacherAttendance',
  teacherAttendanceSchema
);
