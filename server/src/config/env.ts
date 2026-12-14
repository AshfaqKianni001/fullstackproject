import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral fallback secrets for local/preview runs before .env secrets are set.
// Production deployments should always set JWT_SECRET and JWT_REFRESH_SECRET in .env.
const fallbackAccessSecret = crypto.randomBytes(32).toString('hex');
const fallbackRefreshSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  jwtSecret: (process.env.JWT_SECRET || '').trim() || fallbackAccessSecret,
  jwtRefreshSecret: (process.env.JWT_REFRESH_SECRET || '').trim() || fallbackRefreshSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  clientUrl: (process.env.CLIENT_URL || '').trim(),
  appUrl: (process.env.APP_URL || '').trim(),
  adminInviteCode: (process.env.ADMIN_INVITE_CODE || '').trim(),
};
