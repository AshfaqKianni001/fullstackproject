export type Language = 'en' | 'ur' | 'ps';

export interface TranslationDict {
  appName: string;
  signInTitle: string;
  signInSubtitle: string;
  identifierLabel: string;
  identifierPlaceholder: string;
  passwordLabel: string;
  signInButton: string;
  signingIn: string;
  signUpTitle: string;
  signUpSubtitle: string;
  signUpButton: string;
  creatingAccount: string;
  signInTab: string;
  signUpTab: string;
  selectRole: string;
  adminInviteCode: string;
  optionalClass: string;
  setupAdminTitle: string;
  setupAdminSubtitle: string;
  createAdminButton: string;
  fullName: string;
  email: string;
  phone: string;
  rollNo: string;
  role: string;
  status: string;
  active: string;
  inactive: string;
  admin: string;
  teacher: string;
  student: string;
  dashboard: string;
  users: string;
  classesSubjects: string;
  teacherAttendance: string;
  reports: string;
  markAttendance: string;
  classHistory: string;
  myAttendance: string;
  signOut: string;
  lightMode: string;
  darkMode: string;
  totalStudents: string;
  totalTeachers: string;
  totalClasses: string;
  todayAttendance: string;
  present: string;
  absent: string;
  late: string;
  leave: string;
  markAllPresent: string;
  saveAttendance: string;
  saving: string;
  remarks: string;
  date: string;
  month: string;
  classLabel: string;
  subjectLabel: string;
  searchPlaceholder: string;
  addNew: string;
  edit: string;
  delete: string;
  cancel: string;
  confirm: string;
  save: string;
  exportPdf: string;
  exportExcel: string;
  exportCsv: string;
  thresholdWarningTitle: string;
  thresholdWarningBody: string;
  minimumThreshold: string;
  checkIn: string;
  checkOut: string;
  noRecords: string;
  loading: string;
  actions: string;
  percentage: string;
  overallAttendance: string;
  monthlyAttendance: string;
  subjectWise: string;
  calendarTitle: string;
  belowThresholdList: string;
  changePassword: string;
  settings: string;
}

export const translations: Record<Language, TranslationDict> = {
  en: {
    appName: 'CampusPulse',
    signInTitle: 'Sign in to CampusPulse',
    signInSubtitle: 'Use your email or student roll number to access your portal.',
    identifierLabel: 'Email or Roll Number',
    identifierPlaceholder: 'e.g. admin@campuspulse.edu or BSSE-2026-001',
    passwordLabel: 'Password',
    signInButton: 'Sign In',
    signingIn: 'Signing in...',
    signUpTitle: 'Create an account',
    signUpSubtitle: 'Choose your role to register for CampusPulse.',
    signUpButton: 'Create Account',
    creatingAccount: 'Creating account...',
    signInTab: 'Sign In',
    signUpTab: 'Sign Up',
    selectRole: 'Register as',
    adminInviteCode: 'Admin Invite Code',
    optionalClass: 'Class (Optional)',
    setupAdminTitle: 'Initial Administrator Setup',
    setupAdminSubtitle: 'No admin account exists yet. Create the first administrator account to begin.',
    createAdminButton: 'Create Admin Account',
    fullName: 'Full Name',
    email: 'Email Address',
    phone: 'Phone',
    rollNo: 'Roll No',
    role: 'Role',
    status: 'Status',
    active: 'Active',
    inactive: 'Inactive',
    admin: 'Admin',
    teacher: 'Teacher',
    student: 'Student',
    dashboard: 'Dashboard',
    users: 'Teachers & Students',
    classesSubjects: 'Classes & Subjects',
    teacherAttendance: 'Teacher Attendance',
    reports: 'Reports & Export',
    markAttendance: 'Mark Attendance',
    classHistory: 'Class History',
    myAttendance: 'My Attendance',
    signOut: 'Sign Out',
    lightMode: 'Light Mode',
    darkMode: 'Dark Mode',
    totalStudents: 'Active Students',
    totalTeachers: 'Active Teachers',
    totalClasses: 'Classes & Sections',
    todayAttendance: "Today's Attendance",
    present: 'Present',
    absent: 'Absent',
    late: 'Late',
    leave: 'Leave',
    markAllPresent: 'Mark All Present',
    saveAttendance: 'Save Attendance',
    saving: 'Saving...',
    remarks: 'Remarks',
    date: 'Date',
    month: 'Month',
    classLabel: 'Class',
    subjectLabel: 'Subject',
    searchPlaceholder: 'Search by name, email, or roll no...',
    addNew: 'Add New',
    edit: 'Edit',
    delete: 'Delete',
    cancel: 'Cancel',
    confirm: 'Confirm',
    save: 'Save',
    exportPdf: 'Export PDF',
    exportExcel: 'Export Excel',
    exportCsv: 'Export CSV',
    thresholdWarningTitle: 'Attendance Below Minimum Requirement',
    thresholdWarningBody: 'Your attendance percentage is currently below the required institutional minimum.',
    minimumThreshold: 'Minimum Threshold',
    checkIn: 'Check In',
    checkOut: 'Check Out',
    noRecords: 'No records found for the selected criteria.',
    loading: 'Loading...',
    actions: 'Actions',
    percentage: 'Attendance %',
    overallAttendance: 'Overall Attendance',
    monthlyAttendance: 'Monthly Attendance',
    subjectWise: 'Subject-Wise Breakdown',
    calendarTitle: 'Attendance Calendar',
    belowThresholdList: 'Students Below Threshold',
    changePassword: 'Change Password',
    settings: 'Settings',
  },
  ur: {
    appName: 'کیمپس پلس',
    signInTitle: 'کیمپس پلس میں سائن ان کریں',
    signInSubtitle: 'اپنے پورٹل تک رسائی کے لیے ای میل یا رول نمبر درج کریں۔',
    identifierLabel: 'ای میل یا رول نمبر',
    identifierPlaceholder: 'مثلاً admin@campuspulse.edu یا BSSE-2026-001',
    passwordLabel: 'پاس ورڈ',
    signInButton: 'سائن ان',
    signingIn: 'سائن ان ہو رہا ہے...',
    signUpTitle: 'نیا اکاؤنٹ بنائیں',
    signUpSubtitle: 'رجسٹر ہونے کے لیے اپنا کردار منتخب کریں۔',
    signUpButton: 'اکاؤنٹ بنائیں',
    creatingAccount: 'اکاؤنٹ بن رہا ہے...',
    signInTab: 'سائن ان',
    signUpTab: 'رجسٹر',
    selectRole: 'بطور رجسٹر ہوں',
    adminInviteCode: 'ایڈمن انوائٹ کوڈ',
    optionalClass: 'کلاس (اختیاری)',
    setupAdminTitle: 'ابتدائی ایڈمن سیٹ اپ',
    setupAdminSubtitle: 'ابھی کوئی ایڈمن اکاؤنٹ موجود نہیں ہے۔ شروع کرنے کے لیے پہلا ایڈمن اکاؤنٹ بنائیں۔',
    createAdminButton: 'ایڈمن اکاؤنٹ بنائیں',
    fullName: 'پورا نام',
    email: 'ای میل ایڈریس',
    phone: 'فون نمبر',
    rollNo: 'رول نمبر',
    role: 'کردار',
    status: 'حیثیت',
    active: 'فعال',
    inactive: 'غیر فعال',
    admin: 'ایڈمن',
    teacher: 'استاد',
    student: 'طالب علم',
    dashboard: 'ڈیش بورڈ',
    users: 'اساتذہ اور طلبہ',
    classesSubjects: 'کلاسز اور مضامین',
    teacherAttendance: 'اساتذہ کی حاضری',
    reports: 'رپورٹس اور ایکسپورٹ',
    markAttendance: 'حاضری لگائیں',
    classHistory: 'کلاس ہسٹری',
    myAttendance: 'میری حاضری',
    signOut: 'سائن آؤٹ',
    lightMode: 'لائٹ موڈ',
    darkMode: 'ڈارک موڈ',
    totalStudents: 'فعال طلبہ',
    totalTeachers: 'فعال اساتذہ',
    totalClasses: 'کلاسز اور سیکشنز',
    todayAttendance: 'آج کی حاضری',
    present: 'حاضر',
    absent: 'غیر حاضر',
    late: 'تاخیر',
    leave: 'رخصت',
    markAllPresent: 'سب کو حاضر کریں',
    saveAttendance: 'حاضری محفوظ کریں',
    saving: 'محفوظ ہو رہا ہے...',
    remarks: 'ریمارکس',
    date: 'تاریخ',
    month: 'مہینہ',
    classLabel: 'کلاس',
    subjectLabel: 'مضمون',
    searchPlaceholder: 'نام، ای میل یا رول نمبر سے تلاش کریں...',
    addNew: 'نیا شامل کریں',
    edit: 'ترمیم',
    delete: 'حذف کریں',
    cancel: 'منسوخ',
    confirm: 'تصدیق',
    save: 'محفوظ کریں',
    exportPdf: 'PDF ڈاؤن لوڈ',
    exportExcel: 'Excel ڈاؤن لوڈ',
    exportCsv: 'CSV ڈاؤن لوڈ',
    thresholdWarningTitle: 'حاضری مقررہ حد سے کم ہے',
    thresholdWarningBody: 'آپ کی حاضری کا تناسب ادارے کی مقررہ کم از کم حد سے کم ہے۔',
    minimumThreshold: 'کم از کم حد',
    checkIn: 'چیک اِن',
    checkOut: 'چیک آؤٹ',
    noRecords: 'منتخب کردہ فلٹر کے لیے کوئی ریکارڈ نہیں ملا۔',
    loading: 'لوڈ ہو رہا ہے...',
    actions: 'اقدامات',
    percentage: 'حاضری فیصد',
    overallAttendance: 'مجموعی حاضری',
    monthlyAttendance: 'ماہانہ حاضری',
    subjectWise: 'مضمون کے لحاظ سے تفصیل',
    calendarTitle: 'حاضری کیلنڈر',
    belowThresholdList: 'کم حاضری والے طلبہ',
    changePassword: 'پاس ورڈ تبدیل کریں',
    settings: 'ترتیبات',
  },
  ps: {
    appName: 'کیمپس پلس',
    signInTitle: 'کیمپس پلس ته ننوځئ',
    signInSubtitle: 'خپل پورټل ته د لاسرسي لپاره بریښنالیک یا رول نمبر ولیکئ.',
    identifierLabel: 'بریښنالیک یا رول نمبر',
    identifierPlaceholder: 'لکه admin@campuspulse.edu یا BSSE-2026-001',
    passwordLabel: 'پټنوم',
    signInButton: 'ننوتل',
    signingIn: 'ننوځي...',
    signUpTitle: 'نوی حساب جوړ کړئ',
    signUpSubtitle: 'د نوم لیکنې لپاره خپله دنده وټاکئ.',
    signUpButton: 'حساب جوړ کړئ',
    creatingAccount: 'حساب جوړیږي...',
    signInTab: 'ننوتل',
    signUpTab: 'نوم لیکنه',
    selectRole: 'دنده وټاکئ',
    adminInviteCode: 'د اډمین بلنلیک کوډ',
    optionalClass: 'ټولګی (اختیاري)',
    setupAdminTitle: 'لومړنی اډمین تنظیم',
    setupAdminSubtitle: 'تر اوسه اډمین حساب نشته. د پیل لپاره لومړی اډمین حساب جوړ کړئ.',
    createAdminButton: 'اډمین حساب جوړ کړئ',
    fullName: 'بشپړ نوم',
    email: 'بریښنالیک',
    phone: 'تلیفون',
    rollNo: 'رول نمبر',
    role: 'دنده',
    status: 'حالت',
    active: 'فعال',
    inactive: 'غیر فعال',
    admin: 'اډمین',
    teacher: 'استاد',
    student: 'زده کوونکی',
    dashboard: 'ډشبورډ',
    users: 'استادان او زده کوونکي',
    classesSubjects: 'ټولګي او مضامین',
    teacherAttendance: 'د استادانو حاضري',
    reports: 'راپورونه او ایکسپورټ',
    markAttendance: 'حاضري لګول',
    classHistory: 'د ټولګي تاریخچه',
    myAttendance: 'زما حاضري',
    signOut: 'وتل',
    lightMode: 'روښانه بڼه',
    darkMode: 'تیاره بڼه',
    totalStudents: 'فعال زده کوونکي',
    totalTeachers: 'فعال استادان',
    totalClasses: 'ټولګي او برخې',
    todayAttendance: 'د نن حاضري',
    present: 'حاضر',
    absent: 'غیر حاضر',
    late: 'ناوخته',
    leave: 'رخصت',
    markAllPresent: 'ټول حاضر کړئ',
    saveAttendance: 'حاضري خوندي کړئ',
    saving: 'خوندي کیږي...',
    remarks: 'یادښت',
    date: 'نیټه',
    month: 'میاشت',
    classLabel: 'ټولګی',
    subjectLabel: 'مضمون',
    searchPlaceholder: 'د نوم، بریښنالیک یا رول نمبر له مخې پلټنه...',
    addNew: 'نوی اضافه کړئ',
    edit: 'سمون',
    delete: 'له منځه وړل',
    cancel: 'لغوه کول',
    confirm: 'تایید',
    save: 'خوندي کول',
    exportPdf: 'PDF راپور',
    exportExcel: 'Excel راپور',
    exportCsv: 'CSV راپور',
    thresholdWarningTitle: 'حاضري له ټاکل شوې کچې کمه ده',
    thresholdWarningBody: 'ستاسو د حاضرۍ فیصدي د ادارې له ټاکل شوې لږ تر لږه کچې کمه ده.',
    minimumThreshold: 'لږ تر لږه حد',
    checkIn: 'ننوتل ثبتول',
    checkOut: 'وتل ثبتول',
    noRecords: 'د ټاکل شویو شرایطو لپاره هیڅ ریکارډ ونه موندل شو.',
    loading: 'بار کیږي...',
    actions: 'عملیات',
    percentage: 'د حاضرۍ ٪',
    overallAttendance: 'ټوله حاضري',
    monthlyAttendance: 'میاشتنۍ حاضري',
    subjectWise: 'د مضمون له مخې تفصیل',
    calendarTitle: 'د حاضرۍ کلیزه',
    belowThresholdList: 'تر حد کم زده کوونکي',
    changePassword: 'پټنوم بدلول',
    settings: 'تنظیمات',
  },
};
