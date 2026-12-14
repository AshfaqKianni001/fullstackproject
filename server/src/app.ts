import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { getDatabaseStatus } from './config/db.ts';
import { env } from './config/env.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';
import attendanceRoutes from './routes/attendance.routes.ts';
import authRoutes from './routes/auth.routes.ts';
import classRoutes from './routes/class.routes.ts';
import reportRoutes from './routes/report.routes.ts';
import settingsRoutes from './routes/settings.routes.ts';
import subjectRoutes from './routes/subject.routes.ts';
import userRoutes from './routes/user.routes.ts';

export function buildAllowedOrigins(): string[] {
  const origins = [
    'http://localhost:3000',
    'http://localhost:5173',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:5173',
  ];
  if (env.clientUrl) origins.push(env.clientUrl);
  if (env.appUrl) origins.push(env.appUrl);
  return origins;
}

/**
 * Creates the Express API router/app mounted at /api (or root in standalone mode).
 * Separated from server startup so it can run both standalone on Render
 * and alongside Vite middleware on port 3000 in AI Studio.
 */
export function createApiApp(options?: { mountNotFound?: boolean }): Express {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = buildAllowedOrigins();

  app.use(
    helmet({
      // Allow rendering inside AI Studio / Cloud preview iframes and cross-origin embeds
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginOpenerPolicy: false,
      crossOriginResourcePolicy: false,
      frameguard: false,
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      if (!origin) {
        return callback(null, { origin: true, credentials: true });
      }
      const host = (req.headers['x-forwarded-host'] || req.headers.host || '') as string;
      let isSameOrigin = false;
      try {
        isSameOrigin = Boolean(host && new URL(origin).host === host);
      } catch {
        isSameOrigin = false;
      }

      if (isSameOrigin || allowedOrigins.includes(origin)) {
        return callback(null, { origin: true, credentials: true });
      }
      return callback(new Error('Origin not allowed by CORS'), { origin: false });
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    const db = getDatabaseStatus();
    res.json({
      success: true,
      status: 'ok',
      database: db,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/classes', classRoutes);
  app.use('/api/subjects', subjectRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/settings', settingsRoutes);

  if (options?.mountNotFound !== false) {
    app.use('/api', notFoundHandler);
  }

  app.use(errorHandler);
  return app;
}
