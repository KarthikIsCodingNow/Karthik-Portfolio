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

export const mfaDisableSchema = z
  .object({
    currentPassword: z.string().min(1).max(128).optional(),
    password: z.string().min(1).max(128).optional(),
    code: z.string().trim().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
  })
  .refine((data) => Boolean(data.currentPassword || data.password), {
    message: 'Current password is required.',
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
  fullName: z.string().trim().min(1).max(120).optional(),
  email: z.string().trim().email().max(254).optional(),
  phone: z.string().trim().max(40).optional(),
  location: z.string().trim().max(120).optional(),
  degree: z.string().trim().min(1).max(160).optional(),
  institution: z.string().trim().min(1).max(200).optional(),
  graduationYear: z.string().trim().min(1).max(24).optional(),
  currentCgpa: z.coerce.number().min(0).max(10).nullable().optional(),
  cgpaScale: z.coerce.number().min(4).max(10).optional(),
  currentSemester: z.string().trim().min(1).max(60).optional(),
  availabilityStatus: z.string().trim().min(1).max(160).optional(),
  objective: z.string().trim().min(10).max(1200).optional(),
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

export const binaryFlagSchema = z
  .union([z.boolean(), z.number().int().min(0).max(1), z.enum(['0', '1', 'true', 'false'])])
  .transform((val): number => (val === true || val === 1 || val === '1' || val === 'true' ? 1 : 0));

export const cgpaEntrySchema = z.object({
  semesterLabel: z.string().trim().min(1).max(60),
  sgpa: z.coerce.number().min(0).max(10),
  cgpa: z.coerce.number().min(0).max(10),
  credits: z.coerce.number().int().min(1).max(60).nullable().optional(),
  recordedDate: z.string().trim().max(32).default(''),
  notes: z.string().trim().max(300).default(''),
  published: binaryFlagSchema.optional(),
});

export const certificateCreateSchema = z.object({
  title: z.string().trim().min(2).max(180),
  kind: z.enum(['certificate', 'badge']),
  issuer: z.string().trim().min(2).max(160),
  issuedDate: z.string().trim().min(2).max(60),
  credentialId: z.string().trim().max(120).default(''),
  credentialUrl: safeHttpUrlSchema.default(''),
  description: z.string().trim().max(1000).default(''),
  skills: z.string().trim().max(400).default(''),
  published: binaryFlagSchema.optional(),
  featured: binaryFlagSchema.optional(),
});

export const certificateUpdateSchema = certificateCreateSchema.extend({
  removeFile: z.enum(['true', 'false']).optional(),
  removeLogo: z.enum(['true', 'false']).optional(),
});

export const projectCreateSchema = z.object({
  title: z.string().trim().min(2).max(180),
  period: z.string().trim().max(60).default(''),
  category: z.string().trim().max(120).default(''),
  summary: z.string().trim().min(10).max(1500),
  stack: z.string().trim().max(400).default(''),
  metric: z.string().trim().max(240).default(''),
  repoUrl: safeHttpUrlSchema.default(''),
  published: binaryFlagSchema.optional(),
  featured: binaryFlagSchema.optional(),
});

export const projectUpdateSchema = projectCreateSchema.extend({
  removeImage: z.enum(['true', 'false']).optional(),
});

export const statusFlagsSchema = z
  .object({
    published: binaryFlagSchema.optional(),
    featured: binaryFlagSchema.optional(),
  })
  .refine((v) => v.published !== undefined || v.featured !== undefined, {
    message: 'At least one status flag (published or featured) must be supplied.',
  });

export const experienceEntrySchema = z.object({
  role: z.string().trim().min(2).max(160),
  organization: z.string().trim().min(2).max(180),
  period: z.string().trim().min(2).max(80),
  location: z.string().trim().max(120).default(''),
  summary: z.string().trim().min(5).max(1500),
  tags: z.string().trim().max(400).default(''),
  published: binaryFlagSchema.optional(),
  featured: binaryFlagSchema.optional(),
});

export const skillEntrySchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.enum(['languages', 'systems', 'ai', 'other']).default('systems'),
  proficiency: z.string().trim().max(60).default(''),
  summary: z.string().trim().max(400).default(''),
  published: binaryFlagSchema.optional(),
  featured: binaryFlagSchema.optional(),
});

export const achievementEntrySchema = z.object({
  title: z.string().trim().min(2).max(240),
  issuer: z.string().trim().max(140).default(''),
  achievedDate: z.string().trim().max(60).default(''),
  summary: z.string().trim().min(2).max(1000),
  metric: z.string().trim().max(100).default(''),
  published: binaryFlagSchema.optional(),
  featured: binaryFlagSchema.optional(),
});

export const islandSectionUpdateSchema = z.object({
  title: z.string().trim().min(2).max(80),
  subtitle: z.string().trim().max(160).default(''),
  overviewSummary: z.string().trim().min(4).max(800),
  detailNotes: z.string().trim().max(1000).default(''),
  plateLabel: z.string().trim().min(1).max(40),
  published: binaryFlagSchema.optional(),
});

export const islandKeyParamSchema = z.object({
  key: z.enum(['profile', 'projects', 'certifications', 'education', 'skills', 'resume']),
});

export const siteVersionSchema = z.object({
  activeVersion: z.enum(['v1', 'v2', 'v3']),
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
