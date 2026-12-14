import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { isDatabaseConnected } from '../config/db.ts';
import { env } from '../config/env.ts';
import { User, type UserRole } from '../models/index.ts';
import { AppError } from './errorHandler.ts';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  rollNo?: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export interface TokenPayload {
  sub: string;
  role: UserRole;
  type: 'access' | 'refresh';
}

export function requireDatabase(_req: Request, _res: Response, next: NextFunction) {
  if (!isDatabaseConnected()) {
    return next(
      new AppError(
        503,
        'Database is not connected. Please set MONGODB_URI in your environment secrets.'
      )
    );
  }
  return next();
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  try {
    if (!isDatabaseConnected()) {
      return next(
        new AppError(
          503,
          'Database is not connected. Please set MONGODB_URI in your environment secrets.'
        )
      );
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'Authentication required'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError(401, 'Authentication required'));
    }

    let payload: TokenPayload;
    try {
      payload = jwt.verify(token, env.jwtSecret) as TokenPayload;
    } catch {
      return next(new AppError(401, 'Invalid or expired access token'));
    }

    if (payload.type !== 'access') {
      return next(new AppError(401, 'Invalid token type'));
    }

    const user = await User.findById(payload.sub).select('name email rollNo role status');
    if (!user) {
      return next(new AppError(401, 'User account no longer exists'));
    }
    if (user.status !== 'active') {
      return next(new AppError(403, 'Account is deactivated. Contact your administrator.'));
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      rollNo: user.rollNo,
      role: user.role,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, 'You do not have permission to perform this action')
      );
    }
    return next();
  };
}
