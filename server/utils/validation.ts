import { z } from 'zod';

export const strongPasswordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters long.')
  .max(128, 'Password must be at most 128 characters.')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter.')
  .regex(/[a-z]/, 'Password must contain a lowercase letter.')
  .regex(/[0-9]/, 'Password must contain a number.')
  .regex(/[^A-Za-z0-9]/, 'Password must contain a symbol.');

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'URL must begin with https:// or http://' }
  );

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
  totpCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'MFA code must be 6 digits')
    .optional(),
});

export const totpCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
});

export const mfaDisableSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  code: z.string().trim().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
});

export const resetRequestSchema = z.object({
  email: z.string().trim().email().max(254),
});

export const resetConfirmSchema = z.object({
  token: z.string().trim().min(20).max(256),
  newPassword: strongPasswordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: strongPasswordSchema,
});

export const profileUpdateSchema = z.object({
  currentCgpa: z.coerce.number().min(0).max(10).nullable().optional(),
  cgpaScale: z.coerce.number().min(4).max(10).default(10),
  currentSemester: z.string().trim().min(1).max(60),
  availabilityStatus: z.string().trim().min(1).max(160),
  objective: z.string().trim().min(10).max(1200),
  interInstitution: z.string().trim().min(1).max(120).optional(),
  interBoard: z.string().trim().min(1).max(120).optional(),
  interStream: z.string().trim().min(1).max(80).optional(),
  interScore: z.string().trim().min(1).max(40).optional(),
  interYear: z.string().trim().min(2).max(24).optional(),
  schoolInstitution: z.string().trim().min(1).max(120).optional(),
  schoolBoard: z.string().trim().min(1).max(120).optional(),
  schoolScore: z.string().trim().min(1).max(40).optional(),
  schoolYear: z.string().trim().min(2).max(24).optional(),
});

export const cgpaEntrySchema = z.object({
  semesterLabel: z.string().trim().min(1).max(60),
  sgpa: z.coerce.number().min(0).max(10),
  cgpa: z.coerce.number().min(0).max(10),
  credits: z.coerce.number().int().min(1).max(60).optional(),
  recordedDate: z.string().trim().min(4).max(32),
  notes: z.string().trim().max(300).default(''),
});

export const certificateCreateSchema = z.object({
  title: z.string().trim().min(2).max(160),
  kind: z.enum(['certificate', 'badge']),
  issuer: z.string().trim().min(2).max(120),
  issuedDate: z.string().trim().min(3).max(40),
  credentialId: z.string().trim().max(120).default(''),
  credentialUrl: safeHttpUrlSchema.default(''),
  description: z.string().trim().max(600).default(''),
  skills: z.string().trim().max(240).default(''),
});

export const certificateUpdateSchema = certificateCreateSchema.extend({
  removeFile: z.enum(['true', 'false']).optional(),
  removeLogo: z.enum(['true', 'false']).optional(),
});

export const projectCreateSchema = z.object({
  title: z.string().trim().min(2).max(160),
  period: z.string().trim().min(2).max(60),
  category: z.string().trim().min(2).max(60),
  summary: z.string().trim().min(10).max(900),
  stack: z.string().trim().min(2).max(200),
  metric: z.string().trim().min(1).max(80),
  repoUrl: safeHttpUrlSchema.default(''),
});

export const projectUpdateSchema = projectCreateSchema.extend({
  removeImage: z.enum(['true', 'false']).optional(),
});

export const siteAssetKindSchema = z.object({
  kind: z.enum(['portrait', 'portraitHalo', 'banner', 'resume', 'titleSprite']),
});

export const reorderIdsSchema = z.object({
  orderedIds: z.array(z.coerce.number().int().positive()).min(1).max(200),
});

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});
