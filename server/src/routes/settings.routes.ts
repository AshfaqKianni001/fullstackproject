import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.ts';
import { validate } from '../middleware/validate.ts';
import { getGlobalSettings } from '../utils/helpers.ts';

const router = Router();

const updateSettingsSchema = z.object({
  minAttendanceThreshold: z.number().min(0).max(100).optional(),
  instituteName: z.string().trim().min(2).max(120).optional(),
});

// GET /api/settings — Authenticated users can read institute name & attendance threshold
router.get('/', authenticate, async (_req: Request, res: Response, next) => {
  try {
    const settings = await getGlobalSettings();
    res.json({
      success: true,
      data: {
        minAttendanceThreshold: settings.minAttendanceThreshold,
        instituteName: settings.instituteName,
      },
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/settings — Admin updates minimum attendance threshold & institute name
router.put(
  '/',
  authenticate,
  authorize('admin'),
  validate({ body: updateSettingsSchema }),
  async (req: Request, res: Response, next) => {
    try {
      const settings = await getGlobalSettings();
      if (req.body.minAttendanceThreshold !== undefined) {
        settings.minAttendanceThreshold = req.body.minAttendanceThreshold;
      }
      if (req.body.instituteName !== undefined) {
        settings.instituteName = req.body.instituteName;
      }
      await settings.save();

      res.json({
        success: true,
        message: 'Settings updated successfully',
        data: {
          minAttendanceThreshold: settings.minAttendanceThreshold,
          instituteName: settings.instituteName,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
