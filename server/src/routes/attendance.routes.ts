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
  TeacherAttendance,
  User,
} from '../models/index.ts';
import {
  escapeRegex,
  getCurrentTimeString,
  getTodayDateString,
  isValidObjectId,
  parsePagination,
} from '../utils/helpers.ts';

const router = Router();

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const monthRegex = /^\d{4}-\d{2}$/;
const statusEnum = z.enum(['present', 'absent', 'late', 'leave']);

const markAttendanceSchema = z.object({
  subjectId: z.string().trim().min(1),
  date: z.string().regex(dateRegex, 'Date must be YYYY-MM-DD'),
  records: z
    .array(
      z.object({
        studentId: z.string().trim().min(1),
        status: statusEnum,
        remarks: z.string().trim().max(300).optional().or(z.literal('')),
      })
    )
    .min(1, 'At least one student attendance record is required'),
});

const adminTeacherAttendanceSchema = z.object({
  teacherId: z.string().trim().min(1),
  date: z.string().regex(dateRegex, 'Date must be YYYY-MM-DD'),
  status: statusEnum,
  checkIn: z.string().trim().max(10).optional().or(z.literal('')),
  checkOut: z.string().trim().max(10).optional().or(z.literal('')),
  remarks: z.string().trim().max(300).optional().or(z.literal('')),
});

// GET /api/attendance/sheet?subjectId=...&date=YYYY-MM-DD
router.get(
  '/sheet',
  authenticate,
  authorize('admin', 'teacher'),
  async (req: Request, res: Response, next) => {
    try {
      const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId.trim() : '';
      const date =
        typeof req.query.date === 'string' && dateRegex.test(req.query.date)
          ? req.query.date
          : getTodayDateString();

      if (!isValidObjectId(subjectId)) {
        return next(new AppError(400, 'Valid subjectId is required'));
      }

      const subject = await Subject.findById(subjectId).populate(
        'classId',
        'name section academicYear'
      );
      if (!subject) {
        return next(new AppError(404, 'Subject not found'));
      }

      if (
        req.user!.role === 'teacher' &&
        subject.teacherId.toString() !== req.user!.id
      ) {
        return next(
          new AppError(403, 'You can only access attendance sheets for your assigned subjects')
        );
      }

      const cls = subject.classId as unknown as {
        _id: Types.ObjectId;
        name: string;
        section: string;
        academicYear: string;
      };

      const [enrollments, existingRecords] = await Promise.all([
        Enrollment.find({ classId: cls._id })
          .populate('studentId', 'name email rollNo status')
          .lean(),
        StudentAttendance.find({ subjectId: subject._id, date }).lean(),
      ]);

      const recordMap = new Map(
        existingRecords.map((r) => [r.studentId.toString(), r])
      );

      type PopulatedStudent = {
        _id: Types.ObjectId;
        name: string;
        email: string;
        rollNo?: string;
        status: string;
      };
      const students = enrollments
        .map((e) => e.studentId as unknown as PopulatedStudent | null)
        .filter((s): s is PopulatedStudent => s !== null && s.status === 'active')
        .sort((a, b) => (a.rollNo || a.name).localeCompare(b.rollNo || b.name))
        .map((s) => {
          const existing = recordMap.get(s._id.toString());
          return {
            studentId: s._id.toString(),
            name: s.name,
            email: s.email,
            rollNo: s.rollNo || '',
            status: existing ? existing.status : null,
            remarks: existing?.remarks || '',
            marked: Boolean(existing),
          };
        });

      const serverToday = getTodayDateString();
      const isEditable = req.user!.role === 'admin' || date === serverToday;

      return res.json({
        success: true,
        data: {
          subject: {
            id: subject._id.toString(),
            name: subject.name,
            code: subject.code,
          },
          classInfo: {
            id: cls._id.toString(),
            name: cls.name,
            section: cls.section,
            academicYear: cls.academicYear,
          },
          date,
          serverToday,
          isEditable,
          students,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/attendance/mark — Bulk upsert student attendance for subject + date
router.post(
  '/mark',
  authenticate,
  authorize('admin', 'teacher'),
  validate({ body: markAttendanceSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const { subjectId, date, records } = req.body as z.infer<typeof markAttendanceSchema>;

      if (!isValidObjectId(subjectId)) {
        return next(new AppError(400, 'Invalid subjectId'));
      }

      const subject = await Subject.findById(subjectId);
      if (!subject) {
        return next(new AppError(404, 'Subject not found'));
      }

      const serverToday = getTodayDateString();
      if (req.user!.role === 'teacher') {
        if (subject.teacherId.toString() !== req.user!.id) {
          return next(new AppError(403, 'You are not assigned to this subject'));
        }
        if (date !== serverToday) {
          return next(
            new AppError(
              403,
              `Teachers can only mark or edit attendance for today (${serverToday}). Contact an admin for past dates.`
            )
          );
        }
      }

      const enrolledStudentIds = new Set(
        (
          await Enrollment.find({ classId: subject.classId }).select('studentId').lean()
        ).map((e) => e.studentId.toString())
      );

      const validOps = [];
      for (const rec of records) {
        if (!isValidObjectId(rec.studentId) || !enrolledStudentIds.has(rec.studentId)) {
          return next(
            new AppError(
              400,
              `Student ${rec.studentId} is not enrolled in this subject's class`
            )
          );
        }
        validOps.push({
          updateOne: {
            filter: {
              studentId: new Types.ObjectId(rec.studentId),
              subjectId: subject._id,
              date,
            },
            update: {
              $set: {
                classId: subject.classId,
                status: rec.status,
                remarks: rec.remarks || '',
                markedBy: new Types.ObjectId(req.user!.id),
              },
            },
            upsert: true,
          },
        });
      }

      await StudentAttendance.bulkWrite(validOps);

      return res.json({
        success: true,
        message: `Saved attendance for ${validOps.length} student(s) on ${date}`,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/attendance/student/history — Role-scoped paginated attendance log
router.get('/student/history', authenticate, async (req: Request, res: Response, next) => {
  try {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
    const filter: Record<string, unknown> = {};

    if (req.user!.role === 'student') {
      filter.studentId = new Types.ObjectId(req.user!.id);
    } else if (req.user!.role === 'teacher') {
      const assignedSubjectIds = await Subject.distinct('_id', {
        teacherId: new Types.ObjectId(req.user!.id),
      });
      filter.subjectId = { $in: assignedSubjectIds };
    }

    if (
      req.user!.role !== 'student' &&
      typeof req.query.studentId === 'string' &&
      isValidObjectId(req.query.studentId)
    ) {
      filter.studentId = new Types.ObjectId(req.query.studentId);
    }

    if (typeof req.query.classId === 'string' && isValidObjectId(req.query.classId)) {
      filter.classId = new Types.ObjectId(req.query.classId);
    }

    if (typeof req.query.subjectId === 'string' && isValidObjectId(req.query.subjectId)) {
      if (req.user!.role === 'teacher') {
        const ownsSubject = await Subject.exists({
          _id: req.query.subjectId,
          teacherId: req.user!.id,
        });
        if (!ownsSubject) {
          return next(new AppError(403, 'You are not assigned to this subject'));
        }
      }
      filter.subjectId = new Types.ObjectId(req.query.subjectId);
    }

    if (typeof req.query.date === 'string' && dateRegex.test(req.query.date)) {
      filter.date = req.query.date;
    } else if (typeof req.query.month === 'string' && monthRegex.test(req.query.month)) {
      filter.date = { $regex: new RegExp(`^${escapeRegex(req.query.month)}-`) };
    }

    if (
      typeof req.query.status === 'string' &&
      ['present', 'absent', 'late', 'leave'].includes(req.query.status)
    ) {
      filter.status = req.query.status;
    }

    const [rows, total] = await Promise.all([
      StudentAttendance.find(filter)
        .populate('studentId', 'name email rollNo')
        .populate('classId', 'name section')
        .populate('subjectId', 'name code')
        .populate('markedBy', 'name')
        .sort({ date: -1, updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      StudentAttendance.countDocuments(filter),
    ]);

    const data = rows.map((r) => {
      const student = r.studentId as unknown as {
        _id: Types.ObjectId;
        name: string;
        email: string;
        rollNo?: string;
      } | null;
      const cls = r.classId as unknown as {
        _id: Types.ObjectId;
        name: string;
        section: string;
      } | null;
      const subject = r.subjectId as unknown as {
        _id: Types.ObjectId;
        name: string;
        code: string;
      } | null;
      const marker = r.markedBy as unknown as { _id: Types.ObjectId; name: string } | null;

      return {
        id: r._id.toString(),
        date: r.date,
        status: r.status,
        remarks: r.remarks || '',
        student: student
          ? {
              id: student._id.toString(),
              name: student.name,
              email: student.email,
              rollNo: student.rollNo || '',
            }
          : null,
        classInfo: cls
          ? { id: cls._id.toString(), name: cls.name, section: cls.section }
          : null,
        subject: subject
          ? { id: subject._id.toString(), name: subject.name, code: subject.code }
          : null,
        markedBy: marker ? marker.name : '',
      };
    });

    return res.json({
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
    return next(err);
  }
});

// GET /api/attendance/teachers/daily?date=YYYY-MM-DD — Admin daily roster + status for all active teachers
router.get(
  '/teachers/daily',
  authenticate,
  authorize('admin'),
  async (req: Request, res: Response, next) => {
    try {
      const date =
        typeof req.query.date === 'string' && dateRegex.test(req.query.date)
          ? req.query.date
          : getTodayDateString();

      const searchFilter: Record<string, unknown> = { role: 'teacher', status: 'active' };
      if (typeof req.query.search === 'string' && req.query.search.trim()) {
        const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
        searchFilter.$or = [{ name: regex }, { email: regex }];
      }

      const teachers = await User.find(searchFilter)
        .select('name email phone')
        .sort({ name: 1 })
        .lean();

      const records = await TeacherAttendance.find({
        date,
        teacherId: { $in: teachers.map((t) => t._id) },
      }).lean();

      const recordMap = new Map(records.map((r) => [r.teacherId.toString(), r]));

      const data = teachers.map((t) => {
        const rec = recordMap.get(t._id.toString());
        return {
          teacherId: t._id.toString(),
          name: t.name,
          email: t.email,
          phone: t.phone || '',
          date,
          status: rec ? rec.status : null,
          checkIn: rec?.checkIn || '',
          checkOut: rec?.checkOut || '',
          remarks: rec?.remarks || '',
        };
      });

      return res.json({ success: true, date, data });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/attendance/teachers — Teacher views own log, Admin views filtered logs
router.get(
  '/teachers',
  authenticate,
  authorize('admin', 'teacher'),
  async (req: Request, res: Response, next) => {
    try {
      const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
      const filter: Record<string, unknown> = {};

      if (req.user!.role === 'teacher') {
        filter.teacherId = new Types.ObjectId(req.user!.id);
      } else if (
        typeof req.query.teacherId === 'string' &&
        isValidObjectId(req.query.teacherId)
      ) {
        filter.teacherId = new Types.ObjectId(req.query.teacherId);
      }

      if (typeof req.query.date === 'string' && dateRegex.test(req.query.date)) {
        filter.date = req.query.date;
      } else if (typeof req.query.month === 'string' && monthRegex.test(req.query.month)) {
        filter.date = { $regex: new RegExp(`^${escapeRegex(req.query.month)}-`) };
      }

      const [logs, total] = await Promise.all([
        TeacherAttendance.find(filter)
          .populate('teacherId', 'name email phone')
          .sort({ date: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        TeacherAttendance.countDocuments(filter),
      ]);

      const data = logs.map((l) => {
        const teacher = l.teacherId as unknown as {
          _id: Types.ObjectId;
          name: string;
          email: string;
          phone?: string;
        } | null;

        return {
          id: l._id.toString(),
          date: l.date,
          status: l.status,
          checkIn: l.checkIn || '',
          checkOut: l.checkOut || '',
          remarks: l.remarks || '',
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

      return res.json({
        success: true,
        today: getTodayDateString(),
        data,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/attendance/teachers/check-in — Teacher self check-in for today
router.post(
  '/teachers/check-in',
  authenticate,
  authorize('teacher'),
  async (req: Request, res: Response, next) => {
    try {
      const today = getTodayDateString();
      const nowTime = getCurrentTimeString();

      const existing = await TeacherAttendance.findOne({
        teacherId: req.user!.id,
        date: today,
      });

      if (existing && existing.checkIn) {
        return res.json({
          success: true,
          message: 'Already checked in today',
          data: existing,
        });
      }

      const record = await TeacherAttendance.findOneAndUpdate(
        { teacherId: req.user!.id, date: today },
        {
          $set: {
            checkIn: nowTime,
            status: 'present',
            markedBy: new Types.ObjectId(req.user!.id),
          },
        },
        { new: true, upsert: true }
      );

      return res.status(201).json({
        success: true,
        message: `Checked in at ${nowTime}`,
        data: record,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/attendance/teachers/check-out — Teacher self check-out for today
router.post(
  '/teachers/check-out',
  authenticate,
  authorize('teacher'),
  async (req: Request, res: Response, next) => {
    try {
      const today = getTodayDateString();
      const nowTime = getCurrentTimeString();

      const record = await TeacherAttendance.findOne({
        teacherId: req.user!.id,
        date: today,
      });

      if (!record || !record.checkIn) {
        return next(new AppError(400, 'Please check in first before checking out'));
      }

      record.checkOut = nowTime;
      await record.save();

      return res.json({
        success: true,
        message: `Checked out at ${nowTime}`,
        data: record,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// PUT /api/attendance/teachers — Admin marks or edits teacher attendance for any date
router.put(
  '/teachers',
  authenticate,
  authorize('admin'),
  validate({ body: adminTeacherAttendanceSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const { teacherId, date, status, checkIn, checkOut, remarks } = req.body;
      if (!isValidObjectId(teacherId)) {
        return next(new AppError(400, 'Invalid teacherId'));
      }

      const teacher = await User.findOne({ _id: teacherId, role: 'teacher' });
      if (!teacher) {
        return next(new AppError(404, 'Teacher not found'));
      }

      const updated = await TeacherAttendance.findOneAndUpdate(
        { teacherId: teacher._id, date },
        {
          $set: {
            status,
            checkIn: checkIn || '',
            checkOut: checkOut || '',
            remarks: remarks || '',
            markedBy: new Types.ObjectId(req.user!.id),
          },
        },
        { new: true, upsert: true }
      );

      return res.json({
        success: true,
        message: `Teacher attendance saved for ${teacher.name} on ${date}`,
        data: updated,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// Ensure ClassModel is referenced cleanly if needed for future checks
void ClassModel;

export default router;
