import { Router, type Request, type Response } from 'express';
import { Types } from 'mongoose';
import { authenticate, authorize } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import {
  ClassModel,
  Enrollment,
  StudentAttendance,
  Subject,
  TeacherAttendance,
  User,
} from '../models/index.ts';
import {
  calculateAttendancePct,
  escapeRegex,
  getCurrentMonthString,
  getGlobalSettings,
  getTodayDateString,
  isValidObjectId,
} from '../utils/helpers.ts';

const router = Router();

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const monthRegex = /^\d{4}-\d{2}$/;

// GET /api/reports/admin-overview — Admin KPI totals, today %, 14-day trend, below-threshold flags
router.get(
  '/admin-overview',
  authenticate,
  authorize('admin'),
  async (_req: Request, res: Response, next) => {
    try {
      const today = getTodayDateString();
      const settings = await getGlobalSettings();
      const threshold = settings.minAttendanceThreshold;

      const [
        totalStudents,
        totalTeachers,
        totalClasses,
        totalSubjects,
        todayStudentStats,
        todayTeacherCheckIns,
        trendAgg,
        studentTotalsAgg,
      ] = await Promise.all([
        User.countDocuments({ role: 'student', status: 'active' }),
        User.countDocuments({ role: 'teacher', status: 'active' }),
        ClassModel.countDocuments(),
        Subject.countDocuments(),
        StudentAttendance.aggregate([
          { $match: { date: today } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        TeacherAttendance.countDocuments({
          date: today,
          status: { $in: ['present', 'late'] },
        }),
        StudentAttendance.aggregate([
          {
            $group: {
              _id: '$date',
              present: {
                $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] },
              },
              late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
              absent: {
                $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] },
              },
              leave: {
                $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] },
              },
              total: { $sum: 1 },
            },
          },
          { $sort: { _id: -1 } },
          { $limit: 14 },
        ]),
        StudentAttendance.aggregate([
          {
            $group: {
              _id: '$studentId',
              present: {
                $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] },
              },
              late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
              absent: {
                $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] },
              },
              leave: {
                $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] },
              },
              total: { $sum: 1 },
            },
          },
        ]),
      ]);

      const todayCounts = { present: 0, absent: 0, late: 0, leave: 0 };
      for (const item of todayStudentStats) {
        if (item._id in todayCounts) {
          todayCounts[item._id as keyof typeof todayCounts] = item.count;
        }
      }
      const todayTotal =
        todayCounts.present + todayCounts.absent + todayCounts.late + todayCounts.leave;
      const todayPercentage = calculateAttendancePct(
        todayCounts.present,
        todayCounts.late,
        todayTotal
      );

      const trend = trendAgg
        .reverse()
        .map((d) => ({
          date: d._id,
          present: d.present,
          late: d.late,
          absent: d.absent,
          leave: d.leave,
          total: d.total,
          percentage: calculateAttendancePct(d.present, d.late, d.total),
        }));

      // Identify active students below threshold
      const belowIds: Array<{
        studentId: Types.ObjectId;
        present: number;
        late: number;
        absent: number;
        leave: number;
        total: number;
        percentage: number;
      }> = [];

      for (const st of studentTotalsAgg) {
        const pct = calculateAttendancePct(st.present, st.late, st.total);
        if (st.total > 0 && pct < threshold) {
          belowIds.push({
            studentId: st._id,
            present: st.present,
            late: st.late,
            absent: st.absent,
            leave: st.leave,
            total: st.total,
            percentage: pct,
          });
        }
      }

      const flaggedUsers =
        belowIds.length > 0
          ? await User.find({
              _id: { $in: belowIds.map((b) => b.studentId) },
              role: 'student',
              status: 'active',
            })
              .select('name email rollNo')
              .lean()
          : [];

      const userMap = new Map(flaggedUsers.map((u) => [u._id.toString(), u]));
      const belowThresholdStudents = belowIds
        .map((b) => {
          const u = userMap.get(b.studentId.toString());
          if (!u) return null;
          return {
            studentId: u._id.toString(),
            name: u.name,
            email: u.email,
            rollNo: u.rollNo || '',
            present: b.present,
            late: b.late,
            absent: b.absent,
            leave: b.leave,
            totalClasses: b.total,
            percentage: b.percentage,
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
        .sort((a, b) => a.percentage - b.percentage);

      return res.json({
        success: true,
        data: {
          today,
          threshold,
          instituteName: settings.instituteName,
          totals: {
            students: totalStudents,
            teachers: totalTeachers,
            classes: totalClasses,
            subjects: totalSubjects,
          },
          todayAttendance: {
            ...todayCounts,
            totalMarked: todayTotal,
            percentage: todayPercentage,
            teachersCheckedIn: todayTeacherCheckIns,
          },
          trend,
          belowThresholdStudents,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/reports/daily?date=YYYY-MM-DD&classId=&subjectId=
router.get(
  '/daily',
  authenticate,
  authorize('admin', 'teacher'),
  async (req: Request, res: Response, next) => {
    try {
      const date =
        typeof req.query.date === 'string' && dateRegex.test(req.query.date)
          ? req.query.date
          : getTodayDateString();

      const filter: Record<string, unknown> = { date };

      if (req.user!.role === 'teacher') {
        const subjectIds = await Subject.distinct('_id', {
          teacherId: new Types.ObjectId(req.user!.id),
        });
        filter.subjectId = { $in: subjectIds };
      }

      if (typeof req.query.classId === 'string' && isValidObjectId(req.query.classId)) {
        filter.classId = new Types.ObjectId(req.query.classId);
      }

      if (typeof req.query.subjectId === 'string' && isValidObjectId(req.query.subjectId)) {
        if (req.user!.role === 'teacher') {
          const owns = await Subject.exists({
            _id: req.query.subjectId,
            teacherId: req.user!.id,
          });
          if (!owns) return next(new AppError(403, 'Access denied to this subject'));
        }
        filter.subjectId = new Types.ObjectId(req.query.subjectId);
      }

      const records = await StudentAttendance.find(filter)
        .populate('studentId', 'name email rollNo')
        .populate('classId', 'name section')
        .populate('subjectId', 'name code')
        .sort({ classId: 1, subjectId: 1 })
        .lean();

      const summary = { present: 0, absent: 0, late: 0, leave: 0, total: records.length };
      const rows = records.map((r) => {
        summary[r.status]++;
        const student = r.studentId as unknown as {
          _id: Types.ObjectId;
          name: string;
          rollNo?: string;
          email: string;
        } | null;
        const cls = r.classId as unknown as {
          _id: Types.ObjectId;
          name: string;
          section: string;
        } | null;
        const sub = r.subjectId as unknown as {
          _id: Types.ObjectId;
          name: string;
          code: string;
        } | null;

        return {
          id: r._id.toString(),
          date: r.date,
          studentName: student?.name || 'Unknown',
          rollNo: student?.rollNo || '',
          className: cls ? `${cls.name} (${cls.section})` : '',
          subjectName: sub ? `${sub.code} - ${sub.name}` : '',
          status: r.status,
          remarks: r.remarks || '',
        };
      });

      return res.json({
        success: true,
        data: {
          date,
          summary: {
            ...summary,
            percentage: calculateAttendancePct(summary.present, summary.late, summary.total),
          },
          rows,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/reports/monthly?month=YYYY-MM&classId=&subjectId=
router.get(
  '/monthly',
  authenticate,
  authorize('admin', 'teacher'),
  async (req: Request, res: Response, next) => {
    try {
      const month =
        typeof req.query.month === 'string' && monthRegex.test(req.query.month)
          ? req.query.month
          : getCurrentMonthString();

      const settings = await getGlobalSettings();
      const threshold = settings.minAttendanceThreshold;

      const match: Record<string, unknown> = {
        date: { $regex: new RegExp(`^${escapeRegex(month)}-`) },
      };

      if (req.user!.role === 'teacher') {
        const subjectIds = await Subject.distinct('_id', {
          teacherId: new Types.ObjectId(req.user!.id),
        });
        match.subjectId = { $in: subjectIds };
      }

      if (typeof req.query.classId === 'string' && isValidObjectId(req.query.classId)) {
        match.classId = new Types.ObjectId(req.query.classId);
      }

      if (typeof req.query.subjectId === 'string' && isValidObjectId(req.query.subjectId)) {
        if (req.user!.role === 'teacher') {
          const owns = await Subject.exists({
            _id: req.query.subjectId,
            teacherId: req.user!.id,
          });
          if (!owns) return next(new AppError(403, 'Access denied to this subject'));
        }
        match.subjectId = new Types.ObjectId(req.query.subjectId);
      }

      const agg = await StudentAttendance.aggregate([
        { $match: match },
        {
          $group: {
            _id: '$studentId',
            present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
            late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
            absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
            leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
            totalClasses: { $sum: 1 },
          },
        },
      ]);

      const users = await User.find({
        _id: { $in: agg.map((a) => a._id) },
      })
        .select('name email rollNo')
        .lean();

      const userMap = new Map(users.map((u) => [u._id.toString(), u]));

      const rows = agg
        .map((a) => {
          const u = userMap.get(a._id.toString());
          const percentage = calculateAttendancePct(a.present, a.late, a.totalClasses);
          return {
            studentId: a._id.toString(),
            studentName: u?.name || 'Unknown',
            rollNo: u?.rollNo || '',
            email: u?.email || '',
            present: a.present,
            late: a.late,
            absent: a.absent,
            leave: a.leave,
            totalClasses: a.totalClasses,
            percentage,
            belowThreshold: a.totalClasses > 0 && percentage < threshold,
          };
        })
        .sort((a, b) => (a.rollNo || a.studentName).localeCompare(b.rollNo || b.studentName));

      return res.json({
        success: true,
        data: {
          month,
          threshold,
          rows,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/reports/by-class/:classId?month=YYYY-MM
router.get(
  '/by-class/:classId',
  authenticate,
  authorize('admin', 'teacher'),
  async (req: Request, res: Response, next) => {
    try {
      const classId = String(req.params.classId);
      if (!isValidObjectId(classId)) {
        return next(new AppError(400, 'Invalid classId'));
      }

      const cls = await ClassModel.findById(classId).lean();
      if (!cls) return next(new AppError(404, 'Class not found'));

      if (req.user!.role === 'teacher') {
        const teachesInClass = await Subject.exists({
          classId,
          teacherId: req.user!.id,
        });
        if (!teachesInClass) {
          return next(new AppError(403, 'You are not assigned to this class'));
        }
      }

      const settings = await getGlobalSettings();
      const threshold = settings.minAttendanceThreshold;
      const month =
        typeof req.query.month === 'string' && monthRegex.test(req.query.month)
          ? req.query.month
          : null;

      const match: Record<string, unknown> = { classId: new Types.ObjectId(classId) };
      if (month) {
        match.date = { $regex: new RegExp(`^${escapeRegex(month)}-`) };
      }
      if (req.user!.role === 'teacher') {
        const teacherSubjectIds = await Subject.distinct('_id', {
          classId: new Types.ObjectId(classId),
          teacherId: new Types.ObjectId(req.user!.id),
        });
        match.subjectId = { $in: teacherSubjectIds };
      }

      const [enrollments, subjects, studentAgg, subjectAgg] = await Promise.all([
        Enrollment.find({ classId }).populate('studentId', 'name rollNo email').lean(),
        Subject.find(
          req.user!.role === 'teacher'
            ? { classId, teacherId: req.user!.id }
            : { classId }
        )
          .select('name code')
          .lean(),
        StudentAttendance.aggregate([
          { $match: match },
          {
            $group: {
              _id: '$studentId',
              present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
              late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
              absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
              leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
              total: { $sum: 1 },
            },
          },
        ]),
        StudentAttendance.aggregate([
          { $match: match },
          {
            $group: {
              _id: '$subjectId',
              present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
              late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
              absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
              leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
              total: { $sum: 1 },
            },
          },
        ]),
      ]);

      const stMap = new Map(studentAgg.map((s) => [s._id.toString(), s]));
      const subMap = new Map(subjectAgg.map((s) => [s._id.toString(), s]));

      const studentRows = enrollments
        .map((e) => {
          const st = e.studentId as unknown as {
            _id: Types.ObjectId;
            name: string;
            rollNo?: string;
            email: string;
          } | null;
          if (!st) return null;
          const stats = stMap.get(st._id.toString()) || {
            present: 0,
            late: 0,
            absent: 0,
            leave: 0,
            total: 0,
          };
          const percentage = calculateAttendancePct(stats.present, stats.late, stats.total);
          return {
            studentId: st._id.toString(),
            studentName: st.name,
            rollNo: st.rollNo || '',
            email: st.email,
            present: stats.present,
            late: stats.late,
            absent: stats.absent,
            leave: stats.leave,
            totalClasses: stats.total,
            percentage,
            belowThreshold: stats.total > 0 && percentage < threshold,
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .sort((a, b) => (a.rollNo || a.studentName).localeCompare(b.rollNo || b.studentName));

      const subjectRows = subjects.map((sub) => {
        const stats = subMap.get(sub._id.toString()) || {
          present: 0,
          late: 0,
          absent: 0,
          leave: 0,
          total: 0,
        };
        return {
          subjectId: sub._id.toString(),
          name: sub.name,
          code: sub.code,
          present: stats.present,
          late: stats.late,
          absent: stats.absent,
          leave: stats.leave,
          totalRecords: stats.total,
          percentage: calculateAttendancePct(stats.present, stats.late, stats.total),
        };
      });

      return res.json({
        success: true,
        data: {
          classInfo: {
            id: cls._id.toString(),
            name: cls.name,
            section: cls.section,
            academicYear: cls.academicYear,
          },
          month,
          threshold,
          students: studentRows,
          subjects: subjectRows,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/reports/by-student/:studentId?month=YYYY-MM
router.get(
  '/by-student/:studentId',
  authenticate,
  async (req: Request, res: Response, next) => {
    try {
      const requestedId = String(req.params.studentId);
      const targetId = requestedId === 'me' ? req.user!.id : requestedId;

      if (!isValidObjectId(targetId)) {
        return next(new AppError(400, 'Invalid student ID'));
      }

      // Students can only view their own attendance records
      if (req.user!.role === 'student' && targetId !== req.user!.id) {
        return next(new AppError(403, 'Students can only view their own attendance'));
      }

      const student = await User.findOne({ _id: targetId, role: 'student' })
        .select('name email rollNo status')
        .lean();
      if (!student) {
        return next(new AppError(404, 'Student not found'));
      }

      const month =
        typeof req.query.month === 'string' && monthRegex.test(req.query.month)
          ? req.query.month
          : getCurrentMonthString();

      const settings = await getGlobalSettings();
      const threshold = settings.minAttendanceThreshold;

      const baseMatch: Record<string, unknown> = {
        studentId: new Types.ObjectId(targetId),
      };

      if (req.user!.role === 'teacher') {
        const teacherSubjectIds = await Subject.distinct('_id', {
          teacherId: new Types.ObjectId(req.user!.id),
        });
        baseMatch.subjectId = { $in: teacherSubjectIds };
      }

      const monthRegexFilter = new RegExp(`^${escapeRegex(month)}-`);

      const [overallAgg, monthlyAgg, subjectAgg, calendarRows, enrollments] =
        await Promise.all([
          StudentAttendance.aggregate([
            { $match: baseMatch },
            {
              $group: {
                _id: null,
                present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
                late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
                absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
                leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
                total: { $sum: 1 },
              },
            },
          ]),
          StudentAttendance.aggregate([
            { $match: { ...baseMatch, date: { $regex: monthRegexFilter } } },
            {
              $group: {
                _id: null,
                present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
                late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
                absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
                leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
                total: { $sum: 1 },
              },
            },
          ]),
          StudentAttendance.aggregate([
            { $match: baseMatch },
            {
              $group: {
                _id: '$subjectId',
                present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
                late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
                absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
                leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
                total: { $sum: 1 },
              },
            },
          ]),
          StudentAttendance.find({ ...baseMatch, date: { $regex: monthRegexFilter } })
            .populate('subjectId', 'name code')
            .sort({ date: 1 })
            .lean(),
          Enrollment.find({ studentId: targetId })
            .populate('classId', 'name section academicYear')
            .lean(),
        ]);

      const overallStats = overallAgg[0] || {
        present: 0,
        late: 0,
        absent: 0,
        leave: 0,
        total: 0,
      };
      const monthlyStats = monthlyAgg[0] || {
        present: 0,
        late: 0,
        absent: 0,
        leave: 0,
        total: 0,
      };

      const overallPct = calculateAttendancePct(
        overallStats.present,
        overallStats.late,
        overallStats.total
      );
      const monthlyPct = calculateAttendancePct(
        monthlyStats.present,
        monthlyStats.late,
        monthlyStats.total
      );

      // Load enrolled class subjects so subjects with 0 marked classes still display
      const enrolledClassIds = enrollments.map((e) => e.classId).filter(Boolean);
      const subjectQuery: Record<string, unknown> = {
        $or: [
          { classId: { $in: enrolledClassIds.map((c) => (c as { _id: Types.ObjectId })._id) } },
          { _id: { $in: subjectAgg.map((s) => s._id) } },
        ],
      };
      if (req.user!.role === 'teacher') {
        subjectQuery.teacherId = new Types.ObjectId(req.user!.id);
      }

      const subjects = await Subject.find(subjectQuery).select('name code').lean();
      const subStatsMap = new Map(subjectAgg.map((s) => [s._id.toString(), s]));

      const bySubject = subjects.map((sub) => {
        const stats = subStatsMap.get(sub._id.toString()) || {
          present: 0,
          late: 0,
          absent: 0,
          leave: 0,
          total: 0,
        };
        const percentage = calculateAttendancePct(stats.present, stats.late, stats.total);
        return {
          subjectId: sub._id.toString(),
          name: sub.name,
          code: sub.code,
          present: stats.present,
          late: stats.late,
          absent: stats.absent,
          leave: stats.leave,
          totalClasses: stats.total,
          percentage,
          belowThreshold: stats.total > 0 && percentage < threshold,
        };
      });

      const calendar = calendarRows.map((r) => {
        const sub = r.subjectId as unknown as {
          _id: Types.ObjectId;
          name: string;
          code: string;
        } | null;
        return {
          id: r._id.toString(),
          date: r.date,
          status: r.status,
          remarks: r.remarks || '',
          subjectName: sub?.name || '',
          subjectCode: sub?.code || '',
        };
      });

      return res.json({
        success: true,
        data: {
          student: {
            id: student._id.toString(),
            name: student.name,
            email: student.email,
            rollNo: student.rollNo || '',
          },
          classes: enrollments
            .map((e) => e.classId as unknown as {
              _id: Types.ObjectId;
              name: string;
              section: string;
              academicYear: string;
            } | null)
            .filter((c): c is NonNullable<typeof c> => Boolean(c))
            .map((c) => ({
              id: c._id.toString(),
              name: c.name,
              section: c.section,
              academicYear: c.academicYear,
            })),
          month,
          threshold,
          instituteName: settings.instituteName,
          isBelowThreshold: overallStats.total > 0 && overallPct < threshold,
          overall: {
            present: overallStats.present,
            late: overallStats.late,
            absent: overallStats.absent,
            leave: overallStats.leave,
            totalClasses: overallStats.total,
            percentage: overallPct,
          },
          monthly: {
            present: monthlyStats.present,
            late: monthlyStats.late,
            absent: monthlyStats.absent,
            leave: monthlyStats.leave,
            totalClasses: monthlyStats.total,
            percentage: monthlyPct,
          },
          bySubject,
          calendar,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/reports/by-teacher?month=YYYY-MM&teacherId=
router.get(
  '/by-teacher',
  authenticate,
  authorize('admin', 'teacher'),
  async (req: Request, res: Response, next) => {
    try {
      const month =
        typeof req.query.month === 'string' && monthRegex.test(req.query.month)
          ? req.query.month
          : getCurrentMonthString();

      const match: Record<string, unknown> = {
        date: { $regex: new RegExp(`^${escapeRegex(month)}-`) },
      };

      if (req.user!.role === 'teacher') {
        match.teacherId = new Types.ObjectId(req.user!.id);
      } else if (
        typeof req.query.teacherId === 'string' &&
        isValidObjectId(req.query.teacherId)
      ) {
        match.teacherId = new Types.ObjectId(req.query.teacherId);
      }

      const [agg, logs] = await Promise.all([
        TeacherAttendance.aggregate([
          { $match: match },
          {
            $group: {
              _id: '$teacherId',
              present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
              late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
              absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
              leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
              totalDays: { $sum: 1 },
            },
          },
        ]),
        TeacherAttendance.find(match)
          .populate('teacherId', 'name email')
          .sort({ date: -1 })
          .lean(),
      ]);

      const teacherFilter: Record<string, unknown> = { role: 'teacher', status: 'active' };
      if (match.teacherId) {
        teacherFilter._id = match.teacherId;
      }

      const teachers = await User.find(teacherFilter).select('name email phone').sort({ name: 1 }).lean();
      const aggMap = new Map(agg.map((a) => [a._id.toString(), a]));

      const summary = teachers.map((t) => {
        const stats = aggMap.get(t._id.toString()) || {
          present: 0,
          late: 0,
          absent: 0,
          leave: 0,
          totalDays: 0,
        };
        return {
          teacherId: t._id.toString(),
          name: t.name,
          email: t.email,
          present: stats.present,
          late: stats.late,
          absent: stats.absent,
          leave: stats.leave,
          totalDays: stats.totalDays,
          percentage: calculateAttendancePct(stats.present, stats.late, stats.totalDays),
        };
      });

      const formattedLogs = logs.map((l) => {
        const t = l.teacherId as unknown as {
          _id: Types.ObjectId;
          name: string;
          email: string;
        } | null;
        return {
          id: l._id.toString(),
          date: l.date,
          teacherName: t?.name || 'Unknown',
          teacherEmail: t?.email || '',
          status: l.status,
          checkIn: l.checkIn || '',
          checkOut: l.checkOut || '',
          remarks: l.remarks || '',
        };
      });

      return res.json({
        success: true,
        data: {
          month,
          summary,
          logs: formattedLogs,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
