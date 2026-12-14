import { Router, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { validate } from '../middleware/validate.ts';
import {
  ClassModel,
  Enrollment,
  StudentAttendance,
  Subject,
  User,
} from '../models/index.ts';
import { escapeRegex, isValidObjectId, parsePagination } from '../utils/helpers.ts';

const router = Router();

const subjectSchema = z.object({
  name: z.string().trim().min(2, 'Subject name is required').max(100),
  code: z.string().trim().min(2, 'Subject code is required').max(25),
  classId: z.string().trim().min(1, 'Class is required'),
  teacherId: z.string().trim().min(1, 'Teacher is required'),
});

// GET /api/subjects — Role-scoped subjects with pagination and search
router.get('/', authenticate, async (req: Request, res: Response, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
    const filter: Record<string, unknown> = {};

    if (typeof req.query.classId === 'string' && isValidObjectId(req.query.classId)) {
      filter.classId = new Types.ObjectId(req.query.classId);
    }
    if (typeof req.query.teacherId === 'string' && isValidObjectId(req.query.teacherId)) {
      filter.teacherId = new Types.ObjectId(req.query.teacherId);
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ name: regex }, { code: regex }];
    }

    if (req.user!.role === 'teacher') {
      filter.teacherId = new Types.ObjectId(req.user!.id);
    } else if (req.user!.role === 'student') {
      const enrolledClassIds = await Enrollment.distinct('classId', {
        studentId: new Types.ObjectId(req.user!.id),
      });
      filter.classId = { $in: enrolledClassIds };
    }

    const [subjects, total] = await Promise.all([
      Subject.find(filter)
        .populate('classId', 'name section academicYear')
        .populate('teacherId', 'name email phone')
        .sort({ code: 1, name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Subject.countDocuments(filter),
    ]);

    const data = subjects.map((s) => {
      const cls = s.classId as unknown as {
        _id: Types.ObjectId;
        name: string;
        section: string;
        academicYear: string;
      } | null;
      const teacher = s.teacherId as unknown as {
        _id: Types.ObjectId;
        name: string;
        email: string;
        phone?: string;
      } | null;

      return {
        id: s._id.toString(),
        name: s.name,
        code: s.code,
        classId: cls?._id.toString() || null,
        classInfo: cls
          ? {
              id: cls._id.toString(),
              name: cls.name,
              section: cls.section,
              academicYear: cls.academicYear,
            }
          : null,
        teacherId: teacher?._id.toString() || null,
        teacher: teacher
          ? {
              id: teacher._id.toString(),
              name: teacher.name,
              email: teacher.email,
              phone: teacher.phone || '',
            }
          : null,
      };
    });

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
});

// POST /api/subjects — Admin creates subject & assigns teacher to class
router.post(
  '/',
  authenticate,
  authorize('admin'),
  validate({ body: subjectSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const { name, code, classId, teacherId } = req.body;
      if (!isValidObjectId(classId) || !isValidObjectId(teacherId)) {
        return next(new AppError(400, 'Invalid classId or teacherId'));
      }

      const [cls, teacher] = await Promise.all([
        ClassModel.findById(classId),
        User.findOne({ _id: teacherId, role: 'teacher' }),
      ]);

      if (!cls) return next(new AppError(404, 'Selected class not found'));
      if (!teacher) return next(new AppError(404, 'Selected teacher not found'));

      const subject = await Subject.create({
        name,
        code: code.toUpperCase(),
        classId: cls._id,
        teacherId: teacher._id,
      });

      return res.status(201).json({
        success: true,
        data: {
          id: subject._id.toString(),
          name: subject.name,
          code: subject.code,
          classId: cls._id.toString(),
          teacherId: teacher._id.toString(),
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// PATCH /api/subjects/:id — Admin updates subject or reassigns teacher
router.patch(
  '/:id',
  authenticate,
  authorize('admin'),
  validate({ body: subjectSchema.partial() }),
  async (req: Request, res: Response, next) => {
    try {
      const id = String(req.params.id);
      if (!isValidObjectId(id)) {
        return next(new AppError(400, 'Invalid subject ID'));
      }

      const subject = await Subject.findById(id);
      if (!subject) {
        return next(new AppError(404, 'Subject not found'));
      }

      const { name, code, classId, teacherId } = req.body;
      if (name !== undefined) subject.name = name;
      if (code !== undefined) subject.code = code.toUpperCase();

      if (classId !== undefined) {
        if (!isValidObjectId(classId)) return next(new AppError(400, 'Invalid classId'));
        const cls = await ClassModel.findById(classId);
        if (!cls) return next(new AppError(404, 'Class not found'));
        subject.classId = cls._id;
      }

      if (teacherId !== undefined) {
        if (!isValidObjectId(teacherId)) return next(new AppError(400, 'Invalid teacherId'));
        const teacher = await User.findOne({ _id: teacherId, role: 'teacher' });
        if (!teacher) return next(new AppError(404, 'Teacher not found'));
        subject.teacherId = teacher._id;
      }

      await subject.save();

      return res.json({
        success: true,
        data: {
          id: subject._id.toString(),
          name: subject.name,
          code: subject.code,
          classId: subject.classId.toString(),
          teacherId: subject.teacherId.toString(),
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/subjects/:id — Admin deletes subject and associated attendance logs
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  async (req: Request, res: Response, next) => {
    try {
      const id = String(req.params.id);
      if (!isValidObjectId(id)) {
        return next(new AppError(400, 'Invalid subject ID'));
      }

      const deleted = await Subject.findByIdAndDelete(id);
      if (!deleted) {
        return next(new AppError(404, 'Subject not found'));
      }

      await StudentAttendance.deleteMany({ subjectId: id });
      return res.json({ success: true, message: 'Subject deleted successfully' });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
