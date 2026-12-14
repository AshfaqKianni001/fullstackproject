import { Router, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { validate } from '../middleware/validate.ts';
import { ClassModel, Enrollment, Subject, User } from '../models/index.ts';
import { escapeRegex, isValidObjectId, parsePagination } from '../utils/helpers.ts';

const router = Router();

const classSchema = z.object({
  name: z.string().trim().min(2, 'Class name is required').max(100),
  section: z.string().trim().min(1, 'Section is required').max(20),
  academicYear: z.string().trim().min(4, 'Academic year is required').max(20),
});

const enrollSchema = z.object({
  studentIds: z.array(z.string().trim().min(1)).min(1, 'Select at least one student'),
});

// GET /api/classes — Role-scoped list with search and pagination
router.get('/', authenticate, async (req: Request, res: Response, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
    const filter: Record<string, unknown> = {};

    if (typeof req.query.academicYear === 'string' && req.query.academicYear.trim()) {
      filter.academicYear = req.query.academicYear.trim();
    }

    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ name: regex }, { section: regex }, { academicYear: regex }];
    }

    if (req.user!.role === 'teacher') {
      const classIds = await Subject.distinct('classId', {
        teacherId: new Types.ObjectId(req.user!.id),
      });
      filter._id = { $in: classIds };
    } else if (req.user!.role === 'student') {
      const classIds = await Enrollment.distinct('classId', {
        studentId: new Types.ObjectId(req.user!.id),
      });
      filter._id = { $in: classIds };
    }

    const [classes, total] = await Promise.all([
      ClassModel.find(filter)
        .sort({ academicYear: -1, name: 1, section: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ClassModel.countDocuments(filter),
    ]);

    const classIds = classes.map((c) => c._id);
    const [enrollmentCounts, subjectCounts] = await Promise.all([
      Enrollment.aggregate([
        { $match: { classId: { $in: classIds } } },
        { $group: { _id: '$classId', count: { $sum: 1 } } },
      ]),
      Subject.aggregate([
        { $match: { classId: { $in: classIds } } },
        { $group: { _id: '$classId', count: { $sum: 1 } } },
      ]),
    ]);

    const enrollMap = new Map<string, number>(
      enrollmentCounts.map((item) => [item._id.toString(), item.count])
    );
    const subjectMap = new Map<string, number>(
      subjectCounts.map((item) => [item._id.toString(), item.count])
    );

    const data = classes.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      section: c.section,
      academicYear: c.academicYear,
      studentCount: enrollMap.get(c._id.toString()) || 0,
      subjectCount: subjectMap.get(c._id.toString()) || 0,
      createdAt: c.createdAt,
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
});

// POST /api/classes — Admin creates class/section
router.post(
  '/',
  authenticate,
  authorize('admin'),
  validate({ body: classSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const { name, section, academicYear } = req.body;
      const created = await ClassModel.create({
        name,
        section: section.toUpperCase(),
        academicYear,
      });

      res.status(201).json({
        success: true,
        data: {
          id: created._id.toString(),
          name: created.name,
          section: created.section,
          academicYear: created.academicYear,
          studentCount: 0,
          subjectCount: 0,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/classes/:id — Admin updates class
router.patch(
  '/:id',
  authenticate,
  authorize('admin'),
  validate({ body: classSchema.partial() }),
  async (req: Request, res: Response, next) => {
    try {
      const id = String(req.params.id);
      if (!isValidObjectId(id)) {
        return next(new AppError(400, 'Invalid class ID'));
      }

      const cls = await ClassModel.findById(id);
      if (!cls) {
        return next(new AppError(404, 'Class not found'));
      }

      if (req.body.name !== undefined) cls.name = req.body.name;
      if (req.body.section !== undefined) cls.section = req.body.section.toUpperCase();
      if (req.body.academicYear !== undefined) cls.academicYear = req.body.academicYear;

      await cls.save();

      return res.json({
        success: true,
        data: {
          id: cls._id.toString(),
          name: cls.name,
          section: cls.section,
          academicYear: cls.academicYear,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/classes/:id — Admin deletes class (blocks if subjects exist)
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  async (req: Request, res: Response, next) => {
    try {
      const id = String(req.params.id);
      if (!isValidObjectId(id)) {
        return next(new AppError(400, 'Invalid class ID'));
      }

      const subjectCount = await Subject.countDocuments({ classId: id });
      if (subjectCount > 0) {
        return next(
          new AppError(
            409,
            'This class still has subjects assigned. Remove its subjects before deleting.'
          )
        );
      }

      const deleted = await ClassModel.findByIdAndDelete(id);
      if (!deleted) {
        return next(new AppError(404, 'Class not found'));
      }

      await Enrollment.deleteMany({ classId: id });
      return res.json({ success: true, message: 'Class deleted successfully' });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/classes/:id/students — Enrolled students in class (Admin or assigned Teacher)
router.get(
  '/:id/students',
  authenticate,
  authorize('admin', 'teacher'),
  async (req: Request, res: Response, next) => {
    try {
      const classId = String(req.params.id);
      if (!isValidObjectId(classId)) {
        return next(new AppError(400, 'Invalid class ID'));
      }

      if (req.user!.role === 'teacher') {
        const teachesInClass = await Subject.exists({
          classId,
          teacherId: req.user!.id,
        });
        if (!teachesInClass) {
          return next(new AppError(403, 'You are not assigned to any subject in this class'));
        }
      }

      const enrollments = await Enrollment.find({ classId })
        .populate('studentId', 'name email rollNo phone status')
        .lean();

      const students = enrollments
        .map((e) => e.studentId as unknown as {
          _id: Types.ObjectId;
          name: string;
          email: string;
          rollNo?: string;
          phone?: string;
          status: string;
        } | null)
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
        .sort((a, b) => (a.rollNo || a.name).localeCompare(b.rollNo || b.name))
        .map((s) => ({
          id: s._id.toString(),
          name: s.name,
          email: s.email,
          rollNo: s.rollNo || null,
          phone: s.phone || '',
          status: s.status,
        }));

      return res.json({ success: true, data: students });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/classes/:id/enroll — Admin enrolls one or more students
router.post(
  '/:id/enroll',
  authenticate,
  authorize('admin'),
  validate({ body: enrollSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const classId = String(req.params.id);
      if (!isValidObjectId(classId)) {
        return next(new AppError(400, 'Invalid class ID'));
      }

      const cls = await ClassModel.findById(classId);
      if (!cls) {
        return next(new AppError(404, 'Class not found'));
      }

      const validStudentIds = (req.body.studentIds as string[]).filter((sid) =>
        isValidObjectId(sid)
      );
      if (validStudentIds.length === 0) {
        return next(new AppError(400, 'No valid student IDs provided'));
      }

      const existingStudents = await User.find({
        _id: { $in: validStudentIds },
        role: 'student',
      }).select('_id');

      if (existingStudents.length === 0) {
        return next(new AppError(400, 'No matching student accounts found'));
      }

      const ops = existingStudents.map((s) => ({
        updateOne: {
          filter: { studentId: s._id, classId: cls._id },
          update: { $setOnInsert: { studentId: s._id, classId: cls._id } },
          upsert: true,
        },
      }));

      await Enrollment.bulkWrite(ops);

      return res.status(201).json({
        success: true,
        message: `Enrolled ${existingStudents.length} student(s) into ${cls.name} (${cls.section})`,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// DELETE /api/classes/:id/enroll/:studentId — Admin unenrolls a student
router.delete(
  '/:id/enroll/:studentId',
  authenticate,
  authorize('admin'),
  async (req: Request, res: Response, next) => {
    try {
      const classId = String(req.params.id);
      const studentId = String(req.params.studentId);
      if (!isValidObjectId(classId) || !isValidObjectId(studentId)) {
        return next(new AppError(400, 'Invalid ID'));
      }

      const removed = await Enrollment.findOneAndDelete({ classId, studentId });
      if (!removed) {
        return next(new AppError(404, 'Enrollment record not found'));
      }

      return res.json({ success: true, message: 'Student removed from class' });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
