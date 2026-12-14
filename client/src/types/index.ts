export type UserRole = 'admin' | 'teacher' | 'student';
export type UserStatus = 'active' | 'inactive';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  rollNo: string | null;
  role: UserRole;
  phone: string;
  status: UserStatus;
}

export interface ClassItem {
  id: string;
  name: string;
  section: string;
  academicYear: string;
  studentCount?: number;
  subjectCount?: number;
}

export interface DirectoryUser extends AuthUser {
  classes?: Array<{
    _id?: string;
    id?: string;
    name: string;
    section: string;
    academicYear: string;
  }>;
  createdAt?: string;
}

export interface SubjectItem {
  id: string;
  name: string;
  code: string;
  classId: string | null;
  classInfo: ClassItem | null;
  teacherId: string | null;
  teacher: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  } | null;
}

export interface PaginationInfo {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
