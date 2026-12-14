import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from './config/db.ts';
import {
  ClassModel,
  Enrollment,
  Settings,
  StudentAttendance,
  Subject,
  TeacherAttendance,
  User,
  type AttendanceStatus,
} from './models/index.ts';

function formatDateOffset(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function runSeed() {
  const connected = await connectDatabase();
  if (!connected) {
    console.error('[Seed] Cannot seed: MONGODB_URI is missing or unreachable.');
    process.exit(1);
  }

  console.log('[Seed] Clearing existing collections...');
  await Promise.all([
    StudentAttendance.deleteMany({}),
    TeacherAttendance.deleteMany({}),
    Enrollment.deleteMany({}),
    Subject.deleteMany({}),
    ClassModel.deleteMany({}),
    User.deleteMany({}),
    Settings.deleteMany({}),
  ]);

  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';
  const teacherPassword = process.env.SEED_TEACHER_PASSWORD || 'Teacher@123';
  const studentPassword = process.env.SEED_STUDENT_PASSWORD || 'Student@123';

  const [adminHash, teacherHash, studentHash] = await Promise.all([
    bcrypt.hash(adminPassword, 12),
    bcrypt.hash(teacherPassword, 12),
    bcrypt.hash(studentPassword, 12),
  ]);

  // 1. Settings
  await Settings.create({
    key: 'global',
    minAttendanceThreshold: 75,
    instituteName: 'CampusPulse Institute',
  });

  // 2. 1 Admin
  const admin = await User.create({
    name: 'Dr. Tariq Mahmood',
    email: 'admin@campuspulse.edu',
    passwordHash: adminHash,
    role: 'admin',
    phone: '+92-300-1110001',
    status: 'active',
  });

  // 3. 3 Teachers
  const teachers = await User.insertMany([
    {
      name: 'Dr. Ayesha Khan',
      email: 'ayesha.khan@campuspulse.edu',
      passwordHash: teacherHash,
      role: 'teacher',
      phone: '+92-300-2220001',
      status: 'active',
    },
    {
      name: 'Prof. Bilal Ahmad',
      email: 'bilal.ahmad@campuspulse.edu',
      passwordHash: teacherHash,
      role: 'teacher',
      phone: '+92-300-2220002',
      status: 'active',
    },
    {
      name: 'Ms. Sana Afridi',
      email: 'sana.afridi@campuspulse.edu',
      passwordHash: teacherHash,
      role: 'teacher',
      phone: '+92-300-2220003',
      status: 'active',
    },
  ]);

  // 4. 20 Students
  const studentNames = [
    'Hamza Yousafzai',
    'Zainab Khattak',
    'Usman Farooq',
    'Ayesha Siddiqui',
    'Saadullah Wazir',
    'Hira Mansoor',
    'Fawad Durrani',
    'Maryam Shinwari',
    'Bilawal Qureshi',
    'Nimra Tariq',
    'Kamran Orakzai',
    'Fatima Bangash',
    'Daniyal Afridi',
    'Sadia Mohmand',
    'Junaid Khalil',
    'Amina Swati',
    'Taimoor Niazi',
    'Khadija Abbasi',
    'Hassan Marwat',
    'Laiba Tanoli',
  ];

  const students = await User.insertMany(
    studentNames.map((name, idx) => {
      const num = String(idx + 1).padStart(3, '0');
      return {
        name,
        email: `student${num}@campuspulse.edu`,
        rollNo: `BSSE-2026-${num}`,
        passwordHash: studentHash,
        role: 'student' as const,
        phone: `+92-312-5550${num}`,
        status: 'active' as const,
      };
    })
  );

  // 5. 2 Classes
  const [classA, classB] = await ClassModel.insertMany([
    {
      name: 'BS Software Engineering',
      section: 'A',
      academicYear: '2025-2026',
    },
    {
      name: 'BS Software Engineering',
      section: 'B',
      academicYear: '2025-2026',
    },
  ]);

  // 6. Enroll 10 students in Section A and 10 in Section B
  const enrollments = students.map((st, idx) => ({
    studentId: st._id,
    classId: idx < 10 ? classA._id : classB._id,
  }));
  await Enrollment.insertMany(enrollments);

  // 7. Subjects assigned to teachers & classes
  const subjects = await Subject.insertMany([
    {
      name: 'Web Engineering',
      code: 'SE-301',
      classId: classA._id,
      teacherId: teachers[0]._id,
    },
    {
      name: 'Database Systems',
      code: 'SE-302',
      classId: classA._id,
      teacherId: teachers[1]._id,
    },
    {
      name: 'Software Architecture',
      code: 'SE-303',
      classId: classB._id,
      teacherId: teachers[2]._id,
    },
    {
      name: 'Operating Systems',
      code: 'SE-304',
      classId: classB._id,
      teacherId: teachers[0]._id,
    },
  ]);

  // 8. Generate 10 days of realistic StudentAttendance (including today)
  const dates: string[] = [];
  for (let d = 9; d >= 0; d--) {
    dates.push(formatDateOffset(d));
  }

  const studentAttendanceDocs: Array<{
    studentId: mongoose.Types.ObjectId;
    classId: mongoose.Types.ObjectId;
    subjectId: mongoose.Types.ObjectId;
    date: string;
    status: AttendanceStatus;
    remarks: string;
    markedBy: mongoose.Types.ObjectId;
  }> = [];

  for (let dayIdx = 0; dayIdx < dates.length; dayIdx++) {
    const dateStr = dates[dayIdx];

    for (const sub of subjects) {
      const classStudents =
        sub.classId.toString() === classA._id.toString()
          ? students.slice(0, 10)
          : students.slice(10, 20);

      for (let sIdx = 0; sIdx < classStudents.length; sIdx++) {
        const st = classStudents[sIdx];
        let status: AttendanceStatus = 'present';
        let remarks = '';

        // Deliberately give 2 students (idx 2 and idx 8 in each section) < 75% attendance
        if (sIdx === 2 && dayIdx % 2 === 0) {
          status = 'absent';
          remarks = 'Unexcused absence';
        } else if (sIdx === 8 && dayIdx < 4) {
          status = 'absent';
        } else if ((dayIdx + sIdx) % 11 === 0) {
          status = 'late';
          remarks = 'Arrived 10 mins late';
        } else if ((dayIdx + sIdx) % 15 === 0) {
          status = 'leave';
          remarks = 'Approved medical leave';
        }

        studentAttendanceDocs.push({
          studentId: st._id,
          classId: sub.classId,
          subjectId: sub._id,
          date: dateStr,
          status,
          remarks,
          markedBy: sub.teacherId,
        });
      }
    }
  }

  await StudentAttendance.insertMany(studentAttendanceDocs);

  // 9. Generate TeacherAttendance for past 7 days
  const teacherAttendanceDocs = [];
  for (let d = 6; d >= 0; d--) {
    const dateStr = formatDateOffset(d);
    for (let tIdx = 0; tIdx < teachers.length; tIdx++) {
      const teacher = teachers[tIdx];
      const isLate = d === 2 && tIdx === 1;
      const isLeave = d === 4 && tIdx === 2;
      teacherAttendanceDocs.push({
        teacherId: teacher._id,
        date: dateStr,
        status: (isLeave ? 'leave' : isLate ? 'late' : 'present') as AttendanceStatus,
        checkIn: isLeave ? '' : isLate ? '08:45' : '08:15',
        checkOut: isLeave ? '' : '14:30',
        remarks: isLeave ? 'Conference leave' : isLate ? 'Traffic delay' : '',
        markedBy: admin._id,
      });
    }
  }

  await TeacherAttendance.insertMany(teacherAttendanceDocs);

  console.log('[Seed] Successfully seeded CampusPulse database:');
  console.log('  - 1 Admin: admin@campuspulse.edu / ' + adminPassword);
  console.log('  - 3 Teachers: ayesha.khan@campuspulse.edu (etc.) / ' + teacherPassword);
  console.log('  - 20 Students: BSSE-2026-001..020 / ' + studentPassword);
  console.log('  - 2 Classes, 4 Subjects, 10 days of attendance records');

  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
