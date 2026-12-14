import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { validate } from '../middleware/validate.ts';
import {
  Enrollment,
  StudentAttendance,
  Subject,
  TeacherAttendance,
  User,
} from '../models/index.ts';
import { escapeRegex, isValidObjectId, parsePagination } from '../utils/helpers.ts';

const router = Router();

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required'),
  rollNo: z.string().trim().max(40).optional().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  role: z.enum(['admin', 'teacher', 'student']),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  status: z.enum(['active', 'inactive']).optional(),
  classId: z.string().trim().optional().or(z.literal('')),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().optional(),
  rollNo: z.string().trim().max(40).optional().nullable(),
  password: z.string().min(6).max(128).optional().or(z.literal('')),
  role: z.enum(['admin', 'teacher', 'student']).optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  status: z.enum(['active', 'inactive']).optional(),
});

// GET /api/users — Admin only, supports pagination, search, role, status filters
router.get(
  '/',
  authenticate,
  authorize('admin'),
  async (req: Request, res: Response, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = {};

      if (
        typeof req.query.role === 'string' &&
        ['admin', 'teacher', 'student'].includes(req.query.role)
      ) {
        filter.role = req.query.role;
      }

      if (
        typeof req.query.status === 'string' &&
        ['active', 'inactive'].includes(req.query.status)
      ) {
        filter.status = req.query.status;
      }

      if (typeof req.query.search === 'string' && req.query.search.trim()) {
        const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
        filter.$or = [
          { name: regex },
          { email: regex },
          { rollNo: regex },
          { phone: regex },
        ];
      }

      const [users, total] = await Promise.all([
        User.find(filter)
          .select('-passwordHash')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        User.countDocuments(filter),
      ]);

      // Attach enrolled class info for students
      const studentIds = users
        .filter((u) => u.role === 'student')
        .map((u) => u._id);

      const enrollments =
        studentIds.length > 0
          ? await Enrollment.find({ studentId: { $in: studentIds } })
              .populate('classId', 'name section academicYear')
              .lean()
          : [];

      const enrollmentMap = new Map<string, unknown[]>();
      for (const e of enrollments) {
        const key = e.studentId.toString();
        const existing = enrollmentMap.get(key) || [];
        if (e.classId) existing.push(e.classId);
        enrollmentMap.set(key, existing);
      }

      const data = users.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        rollNo: u.rollNo || null,
        role: u.role,
        phone: u.phone || '',
        status: u.status,
        classes: enrollmentMap.get(u._id.toString()) || [],
        createdAt: u.createdAt,
      }));

      res.json({
        success: true,
        data,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/users — Admin creates a teacher, student, or admin
router.post(
  '/',
  authenticate,
  authorize('admin'),
  validate({ body: createUserSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const { name, email, rollNo, password, role, phone, status, classId } = req.body;

      if (role === 'student' && !rollNo) {
        return next(new AppError(400, 'Roll Number is required for student accounts'));
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const user = await User.create({
        name,
        email: email.toLowerCase(),
        ...(rollNo ? { rollNo: rollNo.toUpperCase() } : {}),
        passwordHash,
        role,
        phone: phone || undefined,
        status: status || 'active',
      });

      if (role === 'student' && classId && isValidObjectId(classId)) {
        await Enrollment.updateOne(
          { studentId: user._id, classId },
          { $setOnInsert: { studentId: user._id, classId } },
          { upsert: true }
        );
      }

      return res.status(201).json({
        success: true,
        data: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          rollNo: user.rollNo || null,
          role: user.role,
          phone: user.phone || '',
          status: user.status,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// PATCH /api/users/:id — Admin updates user details
router.patch(
  '/:id',
  authenticate,
  authorize('admin'),
  validate({ body: updateUserSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const id = String(req.params.id);
      if (!isValidObjectId(id)) {
        return next(new AppError(400, 'Invalid user ID'));
      }

      const user = await User.findById(id);
      if (!user) {
        return next(new AppError(404, 'User not found'));
      }

      const { name, email, rollNo, password, role, phone, status } = req.body;

      if (name !== undefined) user.name = name;
      if (email !== undefined) user.email = email.toLowerCase();
      if (rollNo !== undefined) {
        user.rollNo = rollNo ? rollNo.toUpperCase() : undefined;
      }
      if (role !== undefined) user.role = role;
      if (phone !== undefined) user.phone = phone || undefined;
      if (status !== undefined) user.status = status;
      if (password && password.length >= 6) {
        user.passwordHash = await bcrypt.hash(password, 12);
      }

      await user.save();

      return res.json({
        success: true,
        data: {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          rollNo: user.rollNo || null,
          role: user.role,
          phone: user.phone || '',
          status: user.status,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/users/:id — Admin deletes user (protects self-delete and assigned teachers)
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  async (req: Request, res: Response, next) => {
    try {
      const id = String(req.params.id);
      if (!isValidObjectId(id)) {
        return next(new AppError(400, 'Invalid user ID'));
      }
      if (id === req.user!.id) {
        return next(new AppError(400, 'You cannot delete your own active admin account'));
      }

      const user = await User.findById(id);
      if (!user) {
        return next(new AppError(404, 'User not found'));
      }

      if (user.role === 'teacher') {
        const assignedSubjects = await Subject.countDocuments({ teacherId: user._id });
        if (assignedSubjects > 0) {
          return next(
            new AppError(
              409,
              'This teacher is assigned to active subjects. Reassign those subjects before deleting.'
            )
          );
        }
        await TeacherAttendance.deleteMany({ teacherId: user._id });
      }

      if (user.role === 'student') {
        await Promise.all([
          Enrollment.deleteMany({ studentId: user._id }),
          StudentAttendance.deleteMany({ studentId: user._id }),
        ]);
      }

      await user.deleteOne();

      return res.json({
        success: true,
        message: 'User deleted successfully',
      });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
