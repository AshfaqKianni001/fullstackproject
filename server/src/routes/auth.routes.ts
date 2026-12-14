import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router, type CookieOptions, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.ts';
import { authenticate, requireDatabase, type TokenPayload } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { validate } from '../middleware/validate.ts';
import { ClassModel, Enrollment, User, type IUser } from '../models/index.ts';
import { isValidObjectId } from '../utils/helpers.ts';

const router = Router();

const REFRESH_COOKIE_NAME = 'campuspulse_refresh';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please wait 15 minutes and try again.',
  },
});

const loginSchema = z.object({
  identifier: z.string().trim().min(2, 'Email or Roll Number is required').max(120),
  password: z.string().min(4, 'Password is required').max(128),
});

const bootstrapAdminSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  phone: z.string().trim().max(30).optional(),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  role: z.enum(['admin', 'teacher', 'student']),
  rollNo: z.string().trim().max(40).optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  classId: z.string().trim().optional().or(z.literal('')),
  adminInviteCode: z.string().trim().max(128).optional().or(z.literal('')),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
});

function signAccessToken(user: IUser): string {
  const payload: TokenPayload = {
    sub: user._id.toString(),
    role: user.role,
    type: 'access',
  };
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  });
}

function signRefreshToken(user: IUser): string {
  const payload: TokenPayload = {
    sub: user._id.toString(),
    role: user.role,
    type: 'refresh',
  };
  return jwt.sign(payload, env.jwtRefreshSecret, {
    expiresIn: env.jwtRefreshExpiresIn as SignOptions['expiresIn'],
  });
}

function getRefreshCookieOptions(req: Request): CookieOptions {
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    env.nodeEnv === 'production';

  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    ...(isHttps ? { partitioned: true } : {}),
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

function sanitizeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    rollNo: user.rollNo || null,
    role: user.role,
    phone: user.phone || '',
    status: user.status,
  };
}

function verifyCookieOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
  if (!origin) {
    // Allow explicit X-Requested-With header when Origin is absent
    return req.headers['x-requested-with'] === 'XMLHttpRequest';
  }
  try {
    const originHost = new URL(origin).host;
    if (host && originHost === host) return true;
    if (env.clientUrl && origin === env.clientUrl) return true;
    if (env.appUrl && origin === env.appUrl) return true;
  } catch {
    return false;
  }
  return false;
}

// Check if initial admin setup is needed (when database has zero admins)
router.get('/bootstrap-status', requireDatabase, async (_req: Request, res: Response, next) => {
  try {
    const adminCount = await User.countDocuments({ role: 'admin' });
    res.json({
      success: true,
      needsBootstrap: adminCount === 0,
    });
  } catch (err) {
    next(err);
  }
});

// One-time initial admin claim route (locks automatically once any admin exists)
router.post(
  '/bootstrap-admin',
  requireDatabase,
  validate({ body: bootstrapAdminSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const existingAdmin = await User.exists({ role: 'admin' });
      if (existingAdmin) {
        return next(new AppError(403, 'Initial admin setup has already been completed'));
      }

      const { name, email, password, phone } = req.body;
      const passwordHash = await bcrypt.hash(password, 12);

      const admin = await User.create({
        name,
        email: email.toLowerCase(),
        passwordHash,
        role: 'admin',
        phone,
        status: 'active',
      });

      const accessToken = signAccessToken(admin);
      const refreshToken = signRefreshToken(admin);
      res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions(req));

      return res.status(201).json({
        success: true,
        accessToken,
        user: sanitizeUser(admin),
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/auth/public-classes — Public class list for student registration dropdown
router.get('/public-classes', requireDatabase, async (_req: Request, res: Response, next) => {
  try {
    const classes = await ClassModel.find({})
      .select('name section academicYear')
      .sort({ academicYear: -1, name: 1, section: 1 })
      .limit(100)
      .lean();
    res.json({
      success: true,
      data: classes.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        section: c.section,
        academicYear: c.academicYear,
      })),
    });
  } catch (err) {
    next(err);
  }
});

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// POST /api/auth/register — Sign up as Student, Teacher, or Admin
router.post(
  '/register',
  loginLimiter,
  requireDatabase,
  validate({ body: registerSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const { name, email, password, role, rollNo, phone, classId, adminInviteCode } =
        req.body as z.infer<typeof registerSchema>;

      if (role === 'admin') {
        const existingAdmin = await User.exists({ role: 'admin' });
        if (existingAdmin) {
          if (
            !env.adminInviteCode ||
            !adminInviteCode ||
            !timingSafeEquals(adminInviteCode, env.adminInviteCode)
          ) {
            return next(
              new AppError(
                403,
                'An administrator already exists. Enter a valid Admin Invite Code or ask an existing admin to add your account.'
              )
            );
          }
        }
      }

      if (role === 'student' && (!rollNo || !rollNo.trim())) {
        return next(new AppError(400, 'Roll Number is required for student accounts'));
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const user = await User.create({
        name,
        email: email.toLowerCase(),
        ...(role === 'student' && rollNo ? { rollNo: rollNo.trim().toUpperCase() } : {}),
        passwordHash,
        role,
        phone: phone || undefined,
        status: 'active',
      });

      if (role === 'student' && classId && isValidObjectId(classId)) {
        const clsExists = await ClassModel.exists({ _id: classId });
        if (clsExists) {
          await Enrollment.updateOne(
            { studentId: user._id, classId },
            { $setOnInsert: { studentId: user._id, classId } },
            { upsert: true }
          );
        }
      }

      const accessToken = signAccessToken(user);
      const refreshToken = signRefreshToken(user);
      res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions(req));

      return res.status(201).json({
        success: true,
        accessToken,
        user: sanitizeUser(user),
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/auth/login
router.post(
  '/login',
  loginLimiter,
  requireDatabase,
  validate({ body: loginSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const { identifier, password } = req.body as {
        identifier: string;
        password: string;
      };

      const normalizedLower = identifier.toLowerCase();
      const normalizedUpper = identifier.toUpperCase();

      const user = await User.findOne({
        $or: [{ email: normalizedLower }, { rollNo: normalizedUpper }],
      }).select('+passwordHash');

      if (!user) {
        return next(new AppError(401, 'Invalid credentials'));
      }

      if (user.status !== 'active') {
        return next(
          new AppError(403, 'Your account is inactive. Please contact an administrator.')
        );
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        return next(new AppError(401, 'Invalid credentials'));
      }

      const accessToken = signAccessToken(user);
      const refreshToken = signRefreshToken(user);

      res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions(req));

      return res.json({
        success: true,
        accessToken,
        user: sanitizeUser(user),
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /api/auth/refresh
router.post('/refresh', requireDatabase, async (req: Request, res: Response, next) => {
  try {
    if (!verifyCookieOrigin(req)) {
      return next(new AppError(403, 'Invalid request origin'));
    }

    const token = req.cookies?.[REFRESH_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      return next(new AppError(401, 'No refresh session found'));
    }

    let payload: TokenPayload;
    try {
      payload = jwt.verify(token, env.jwtRefreshSecret) as TokenPayload;
    } catch {
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
      return next(new AppError(401, 'Session expired. Please sign in again.'));
    }

    if (payload.type !== 'refresh') {
      return next(new AppError(401, 'Invalid refresh token'));
    }

    const user = await User.findById(payload.sub);
    if (!user || user.status !== 'active') {
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
      return next(new AppError(401, 'Account unavailable'));
    }

    const accessToken = signAccessToken(user);
    return res.json({
      success: true,
      accessToken,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/logout
router.post('/logout', (req: Request, res: Response, next) => {
  if (req.cookies?.[REFRESH_COOKIE_NAME] && !verifyCookieOrigin(req)) {
    return next(new AppError(403, 'Invalid request origin'));
  }
  const opts = getRefreshCookieOptions(req);
  res.clearCookie(REFRESH_COOKIE_NAME, {
    path: '/api/auth',
    httpOnly: true,
    secure: opts.secure,
    sameSite: opts.sameSite,
  });
  return res.json({ success: true, message: 'Signed out successfully' });
});

// GET /api/auth/me
router.get('/me', authenticate, async (req: Request, res: Response, next) => {
  try {
    const user = await User.findById(req.user!.id);
    if (!user) {
      return next(new AppError(404, 'User not found'));
    }
    return res.json({ success: true, user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/change-password
router.post(
  '/change-password',
  authenticate,
  validate({ body: changePasswordSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const { currentPassword, newPassword } = req.body;
      const user = await User.findById(req.user!.id).select('+passwordHash');
      if (!user) {
        return next(new AppError(404, 'User not found'));
      }

      const valid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!valid) {
        return next(new AppError(400, 'Current password is incorrect'));
      }

      user.passwordHash = await bcrypt.hash(newPassword, 12);
      await user.save();

      return res.json({ success: true, message: 'Password updated successfully' });
    } catch (err) {
      return next(err);
    }
  }
);

export default router;
