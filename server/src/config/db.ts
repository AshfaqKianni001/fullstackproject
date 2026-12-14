import mongoose from 'mongoose';
import { env } from './env.ts';

let connectionAttempted = false;
let lastConnectionError: string | null = null;

/**
 * Connects to MongoDB Atlas using Mongoose.
 * If MONGODB_URI is not configured yet, logs a clear message without crashing
 * the web server so the UI can display an actionable configuration notice.
 */
export async function connectDatabase(): Promise<boolean> {
  if (mongoose.connection.readyState === 1) {
    return true;
  }

  if (!env.mongodbUri) {
    lastConnectionError = 'MONGODB_URI environment variable is not configured.';
    console.warn('[DB] MONGODB_URI is not set. Database endpoints will return 503 until configured.');
    return false;
  }

  connectionAttempted = true;
  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000,
    });
    lastConnectionError = null;
    console.log('[DB] Connected to MongoDB successfully.');
    return true;
  } catch (err) {
    lastConnectionError = err instanceof Error ? err.message : 'Failed to connect to MongoDB.';
    console.error('[DB] MongoDB connection error:', lastConnectionError);
    return false;
  }
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export function getDatabaseStatus() {
  const states: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    connected: mongoose.connection.readyState === 1,
    state: states[mongoose.connection.readyState] || 'unknown',
    configured: Boolean(env.mongodbUri),
    attempted: connectionAttempted,
    error: lastConnectionError,
  };
}
