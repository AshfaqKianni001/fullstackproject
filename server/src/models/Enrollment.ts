import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IEnrollment extends Document {
  studentId: Types.ObjectId;
  classId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const enrollmentSchema = new Schema<IEnrollment>(
  {
    studentId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    classId: {
      type: Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

// Prevent enrolling the same student twice into the same class
enrollmentSchema.index({ studentId: 1, classId: 1 }, { unique: true });

export const Enrollment = mongoose.model<IEnrollment>('Enrollment', enrollmentSchema);
