import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave';

export interface IStudentAttendance extends Document {
  studentId: Types.ObjectId;
  classId: Types.ObjectId;
  subjectId: Types.ObjectId;
  date: string; // Normalized YYYY-MM-DD format
  status: AttendanceStatus;
  remarks?: string;
  markedBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const studentAttendanceSchema = new Schema<IStudentAttendance>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    classId: {
      type: Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
      index: true,
    },
    subjectId: {
      type: Schema.Types.ObjectId,
      ref: 'Subject',
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'],
      index: true,
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'late', 'leave'],
      required: true,
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    markedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

// Unique compound index prevents duplicate attendance for the same student, subject, and date
studentAttendanceSchema.index(
  { studentId: 1, subjectId: 1, date: 1 },
  { unique: true }
);

export const StudentAttendance = mongoose.model<IStudentAttendance>(
  'StudentAttendance',
  studentAttendanceSchema
);
