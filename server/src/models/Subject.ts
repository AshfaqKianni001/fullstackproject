import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISubject extends Document {
  name: string;
  code: string;
  classId: Types.ObjectId;
  teacherId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const subjectSchema = new Schema<ISubject>(
  {
    name: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
      maxlength: 100,
    },
    code: {
      type: String,
      required: [true, 'Subject code is required'],
      trim: true,
      uppercase: true,
      maxlength: 25,
    },
    classId: {
      type: Schema.Types.ObjectId,
      ref: 'Class',
      required: true,
      index: true,
    },
    teacherId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate subject codes within the same class
subjectSchema.index({ code: 1, classId: 1 }, { unique: true });

export const Subject = mongoose.model<ISubject>('Subject', subjectSchema);
