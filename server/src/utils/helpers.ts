import { Types } from 'mongoose';
import { Settings } from '../models/index.ts';

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isValidObjectId(id: string): boolean {
  return Types.ObjectId.isValid(id);
}

/**
 * Returns today's date normalized as YYYY-MM-DD in server local time.
 */
export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthString(): string {
  return getTodayDateString().slice(0, 7);
}

export function getCurrentTimeString(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function parsePagination(query: Record<string, unknown>) {
  const pageRaw = Number(query.page || 1);
  const limitRaw = Number(query.limit || 20);
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1;
  const limit =
    Number.isFinite(limitRaw) && limitRaw >= 1 ? Math.min(Math.floor(limitRaw), 100) : 20;
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function calculateAttendancePct(present: number, late: number, total: number): number {
  if (total <= 0) return 0;
  return Number((((present + late) / total) * 100).toFixed(1));
}

export async function getGlobalSettings() {
  let settings = await Settings.findOne({ key: 'global' });
  if (!settings) {
    settings = await Settings.create({
      key: 'global',
      minAttendanceThreshold: 75,
      instituteName: 'CampusPulse Institute',
    });
  }
  return settings;
}
