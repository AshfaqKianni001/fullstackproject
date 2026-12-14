import mongoose, { Schema, type Document } from 'mongoose';

export interface IClass extends Document {
  name: string;
  section: string;
  academicYear: string;
  createdAt: Date;
  updatedAt: Date;
}

const classSchema = new Schema<IClass>(
  {
    name: {
      type: String,
      required: [true, 'Class name is required'],
      trim: true,
      maxlength: 100,
    },
    section: {
      type: String,
      required: [true, 'Section is required'],
      trim: true,
      uppercase: true,
      maxlength: 20,
    },
    academicYear: {
      type: String,
      required: [true, 'Academic year is required'],
      trim: true,
      maxlength: 20,
    },
  },
  { timestamps: true }
);

// Prevent duplicate class + section + academicYear combinations
classSchema.index({ name: 1, section: 1, academicYear: 1 }, { unique: true });

export const ClassModel = mongoose.model<IClass>('Class', classSchema);
