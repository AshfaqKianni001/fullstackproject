import mongoose, { Schema, type Document } from 'mongoose';

export type UserRole = 'admin' | 'teacher' | 'student';
export type UserStatus = 'active' | 'inactive';

export interface IUser extends Document {
  name: string;
  email: string;
  rollNo?: string;
  passwordHash: string;
  role: UserRole;
  phone?: string;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    rollNo: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      unique: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // Never return password hashes in queries by default
    },
    role: {
      type: String,
      enum: ['admin', 'teacher', 'student'],
      required: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 30,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
  },
  { timestamps: true }
);

// Text index for fast search by name, email, or rollNo
userSchema.index({ name: 'text', email: 'text', rollNo: 'text' });

export const User = mongoose.model<IUser>('User', userSchema);
