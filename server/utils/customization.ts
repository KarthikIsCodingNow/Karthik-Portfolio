import { DbClient } from '../db/client.js';
import { z } from 'zod';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const optionalHexColor = z
  .string()
  .trim()
  .refine((v) => v === '' || HEX_COLOR_RE.test(v), 'Must be empty (auto) or a 6-digit hex color.');
const PHONE_RE = /^[+0-9()\s-]{6,24}$/;

export const siteCustomizationSchema = z.object({
  // Colors
  primaryBg: z.string().regex(HEX_COLOR_RE, 'Primary color must be a 6-digit hex color (e.g. #380B12).'),
  secondaryBg: z.string().regex(HEX_COLOR_RE, 'Secondary color must be a 6-digit hex color (e.g. #F5EFEA).'),
  accentColor: z.string().regex(HEX_COLOR_RE, 'Primary accent must be a 6-digit hex color.').default('#D96B43'),
  accentSecondary: z.string().regex(HEX_COLOR_RE, 'Secondary accent must be a 6-digit hex color.').default('#8E3B46'),
  navPillBgColor: optionalHexColor.default(''),
  navPillTextColor: optionalHexColor.default(''),
  navPillActiveBgColor: optionalHexColor.default(''),
  navPillActiveTextColor: optionalHexColor.default(''),
  ctaButtonBgColor: optionalHexColor.default(''),
  ctaButtonTextColor: optionalHexColor.default(''),

  // Typography & Sizing
  displayFont: z.enum(['Archivo Black', 'Space Mono', 'Inter']),
  monoFont: z.enum(['Space Mono', 'Inter']),
  bodyFont: z.enum(['Inter', 'Space Mono']),
  heroSizeVw: z.coerce.number().min(8).max(24),
  marqueeSizeVw: z.coerce.number().min(5).max(16),
  ctaSizeVw: z.coerce.number().min(6).max(20),

  // Navigation & Links
  navLogoText: z.string().trim().min(1).max(24),
  navLinkSystems: z.string().trim().min(1).max(24),
  navLinkCredentials: z.string().trim().min(1).max(24),
  navLinkBenchmarks: z.string().trim().min(1).max(24),
  navLinkContact: z.string().trim().min(1).max(24),
  githubUrl: z.string().trim().max(300).refine(isValidHttpUrl, 'Invalid HTTP/HTTPS URL'),
  leetcodeUrl: z.string().trim().max(300).refine(isValidHttpUrl, 'Invalid HTTP/HTTPS URL'),
  linkedinUrl: z.string().trim().max(300).refine(isValidHttpUrl, 'Invalid HTTP/HTTPS URL'),
  instagramUrl: z.string().trim().max(300).refine(isValidHttpUrl, 'Invalid HTTP/HTTPS URL'),
  kaggleUrl: z.string().trim().max(300).refine(isValidHttpUrl, 'Invalid HTTP/HTTPS URL'),
  codechefUrl: z.string().trim().max(300).refine(isValidHttpUrl, 'Invalid HTTP/HTTPS URL'),
  contactEmail: z.string().trim().email('Invalid contact email').max(254),
  contactPhone: z.string().trim().regex(PHONE_RE, 'Invalid phone number format'),
  showHeroSocialRail: z.boolean().default(true),

  // Hero & Profile Media
  heroKicker: z.string().trim().max(180),
  heroTitleLine1: z.string().trim().min(1).max(40),
  heroTitleLine2: z.string().trim().max(40),
  heroTextAlign: z.enum(['left', 'center', 'right']).default('left'),
  heroRevealText: z.string().trim().max(140).default('CS MAJOR · AI & COMPUTER VISION SYSTEMS'),
  heroLocationLabel: z.string().trim().min(1).max(120),
  heroRightSub: z.string().trim().min(1).max(160),
  scrollRingText: z.string().trim().min(3).max(40),
  heroPortraitUrl: z.string().trim().max(300).refine(isValidAssetOrHttpUrl, 'Invalid portrait media path or URL').default(''),
  heroPortraitHaloUrl: z.string().trim().max(300).refine(isValidAssetOrHttpUrl, 'Invalid portrait halo path or URL').default(''),
  heroPortraitHaloHash: z.string().trim().max(120).default(''),
  heroPortraitScale: z.coerce.number().min(0.5).max(2.2).default(1),
  dockedPortraitOffsetX: z.coerce.number().min(-60).max(60).default(0),
  dockedPortraitOffsetY: z.coerce.number().min(-60).max(60).default(12),
  dockedPortraitScale: z.coerce.number().min(0.6).max(2.8).default(1.45),
  enableHeroHalo: z.boolean().default(false),
  heroHaloColor: z.string().trim().regex(HEX_COLOR_RE, 'Invalid hero halo hex color').default('#D96B43'),
  heroHaloIntensity: z.coerce.number().min(0).max(2).default(1),
  heroTitleSpriteUrl: z.string().trim().max(300).refine(isValidAssetOrHttpUrl, 'Invalid title sprite path or URL').default(''),
  heroTitleSpriteHash: z.string().trim().max(120).default(''),
  heroBannerUrl: z.string().trim().max(300).refine(isValidAssetOrHttpUrl, 'Invalid banner media path or URL').default(''),
  resumePdfUrl: z.string().trim().max(300).refine(isValidAssetOrHttpUrl, 'Invalid resume media path or URL').default(''),

  // Marquee
  marqueeRow1: z.string().trim().min(4).max(300),
  marqueeRow2: z.string().trim().min(4).max(300),
  marqueeSkewDeg: z.coerce.number().min(-6).max(6),

  // Sections & Featured Internship
  systemsKicker: z.string().trim().min(1).max(80),
  systemsHeading: z.string().trim().min(1).max(60),
  internshipIndex: z.string().trim().min(1).max(8),
  internshipTitle: z.string().trim().min(1).max(80),
  internshipMeta: z.string().trim().min(1).max(140),
  internshipSummary: z.string().trim().min(10).max(900),
  internshipTags: z.string().trim().min(1).max(240),
  credentialsKicker: z.string().trim().min(1).max(80),
  credentialsHeading: z.string().trim().min(1).max(60),
  benchmarksKicker: z.string().trim().min(1).max(80),
  benchmarksHeading: z.string().trim().min(1).max(60),
  benchmarksSub: z.string().trim().min(1).max(240),

  // CTA & Footer
  ctaLine1: z.string().trim().min(1).max(24),
  ctaLine2: z.string().trim().max(24),
  ctaPrimaryLabel: z.string().trim().min(1).max(40),
  ctaSecondaryLabel: z.string().trim().min(1).max(40),
  footerNote: z.string().trim().max(200),

  // Motion & Borders
  scrollSpinSeconds: z.coerce.number().min(4).max(40),
  marqueeSpeedSeconds: z.coerce.number().min(10).max(80),
  borderWidthPx: z.coerce.number().int().min(1).max(6),
  showBottomProgressBar: z.boolean().default(true),
  bottomBarColor: z.string().trim().regex(HEX_COLOR_RE, 'Invalid bottom bar hex color').default('#D96B43'),
  bottomBarHeightPx: z.coerce.number().int().min(4).max(24).default(10),
});

export type SiteCustomization = z.infer<typeof siteCustomizationSchema>;

function isValidHttpUrl(val: string): boolean {
  if (!val) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidAssetOrHttpUrl(val: string): boolean {
  if (!val) return true;
  if (/^\/media\/(site|projects|logos|certificates)\/[a-f0-9-]{36}\.(pdf|png|jpg|webp)$/.test(val)) {
    return true;
  }
  return isValidHttpUrl(val);
}

export const DEFAULT_CUSTOMIZATION: SiteCustomization = {
  primaryBg: '#380B12',
  secondaryBg: '#F5EFEA',
  accentColor: '#D96B43',
  accentSecondary: '#8E3B46',
  navPillBgColor: '',
  navPillTextColor: '',
  navPillActiveBgColor: '',
  navPillActiveTextColor: '',
  ctaButtonBgColor: '',
  ctaButtonTextColor: '',

  displayFont: 'Archivo Black',
  monoFont: 'Space Mono',
  bodyFont: 'Inter',
  heroSizeVw: 16,
  marqueeSizeVw: 10,
  ctaSizeVw: 14,

  navLogoText: 'KG.',
  navLinkSystems: 'Projects',
  navLinkCredentials: 'Certifications',
  navLinkBenchmarks: 'Skills',
  navLinkContact: 'Contact',
  githubUrl: 'https://github.com/KarthikIsCodingNow',
  leetcodeUrl: 'https://leetcode.com/u/karthikeya2503/',
  linkedinUrl: 'https://www.linkedin.com/in/karthikeya-ganugula/',
  instagramUrl: 'https://www.instagram.com/karthikeyaganugula',
  kaggleUrl: 'https://www.kaggle.com/karthikeyaganugula',
  codechefUrl: 'https://www.codechef.com',
  contactEmail: 'karthikeyaganugula07@gmail.com',
  contactPhone: '+91 9281461306',
  showHeroSocialRail: true,

  heroKicker: '',
  heroTitleLine1: 'AI / CV',
  heroTitleLine2: 'SYSTEMS',
  heroTextAlign: 'left',
  heroRevealText: 'CS MAJOR · AI & COMPUTER VISION SYSTEMS',
  heroLocationLabel: 'BASED IN VIJAYAWADA / AMARAVATI',
  heroRightSub: 'FOREST ECOLOGY LAB · PYTORCH · TENSORFLOW.JS · REACT',
  scrollRingText: 'SCROLL DOWN • ',
  heroPortraitUrl: '',
  heroPortraitHaloUrl: '',
  heroPortraitHaloHash: '',
  heroPortraitScale: 1,
  dockedPortraitOffsetX: 0,
  dockedPortraitOffsetY: 12,
  dockedPortraitScale: 1.45,
  enableHeroHalo: false,
  heroHaloColor: '#D96B43',
  heroHaloIntensity: 1,
  heroTitleSpriteUrl: '',
  heroTitleSpriteHash: '',
  heroBannerUrl: '',
  resumePdfUrl: '',

  marqueeRow1:
    'AI/ML • COMPUTER VISION • 3D POINT CLOUDS • PYTORCH • TENSORFLOW.JS • FULL-STACK •',
  marqueeRow2:
    'CLAIMCLARITY AI • MAILGUARD TRACE-AI • QUANTUMTREE TLS • SECURE-REGENT CRM • IBM JAVA • MONGODB •',
  marqueeSkewDeg: -2,

  systemsKicker: '01 // PRACTICE & PROJECTS',
  systemsHeading: 'PROJECTS',
  internshipIndex: '00',
  internshipTitle: 'FOREST ECOLOGY CV INTERN',
  internshipMeta: 'FOREST ECOLOGY LAB, SRMAP, AMARAVATI · MAY 2026 – AUG 2026',
  internshipSummary:
    'Developed an AI-assisted tree measurement system estimating tree height, DBH, and above-ground biomass using mobile camera and sensor data. Implemented trunk detection, sensor fusion, multi-frame confidence scoring, error estimation, and client-side 3D point-cloud visualization deployed for mobile performance.',
  internshipTags: 'JAVASCRIPT, TENSORFLOW.JS, SENSOR FUSION, 3D POINT CLOUD, VERCEL',
  credentialsKicker: '02 // ACADEMICS, CGPA & CERTIFICATIONS',
  credentialsHeading: 'CERTIFICATIONS',
  benchmarksKicker: '03 // TECHNICAL STACK & RECORDS',
  benchmarksHeading: 'SKILLS',
  benchmarksSub:
    'Core programming stack, language certifications, and national-level competitive records.',

  ctaLine1: "LET'S",
  ctaLine2: 'BUILD',
  ctaPrimaryLabel: 'EMAIL KARTHIKEYA',
  ctaSecondaryLabel: 'ADMIN VAULT',
  footerNote: '',

  scrollSpinSeconds: 12,
  marqueeSpeedSeconds: 28,
  borderWidthPx: 2,
  showBottomProgressBar: true,
  bottomBarColor: '#D96B43',
  bottomBarHeightPx: 10,
};

export type PortfolioVersion = 'v1' | 'v2' | 'v3';

export async function getActivePortfolioVersion(
  db: DbClient
): Promise<PortfolioVersion> {
  const row = await db.queryOne<{ active_version: string }>(
    'SELECT active_version FROM site_settings WHERE id = 1 LIMIT 1'
  );
  if (row?.active_version === 'v3') return 'v3';
  return row?.active_version === 'v2' ? 'v2' : 'v1';
}

export async function setActivePortfolioVersion(
  db: DbClient,
  version: PortfolioVersion
): Promise<void> {
  const now = new Date().toISOString();
  const existing = await db.queryOne<{ id: number }>(
    'SELECT id FROM site_settings WHERE id = 1 LIMIT 1'
  );
  if (existing) {
    await db.execute(
      'UPDATE site_settings SET active_version = ?, updated_at = ? WHERE id = 1',
      [version, now]
    );
  } else {
    await db.execute(
      'INSERT INTO site_settings (id, active_version, updated_at) VALUES (1, ?, ?)',
      [version, now]
    );
  }
}

export async function getSiteCustomization(
  db: DbClient,
  ownerId?: number
): Promise<SiteCustomization> {
  const row =
    ownerId !== undefined
      ? await db.queryOne<{ config_json: string }>(
          "SELECT config_json FROM site_customization WHERE owner_id = ? AND version = 'v1' LIMIT 1",
          [ownerId]
        )
      : await db.queryOne<{ config_json: string }>(
          "SELECT config_json FROM site_customization WHERE version = 'v1' ORDER BY id ASC LIMIT 1"
        );

  if (!row) {
    return { ...DEFAULT_CUSTOMIZATION };
  }

  try {
    const parsedJson = JSON.parse(row.config_json) as Record<string, unknown>;
    const merged = { ...DEFAULT_CUSTOMIZATION, ...parsedJson };
    const validated = siteCustomizationSchema.safeParse(merged);
    if (validated.success) {
      return validated.data;
    }
  } catch {
    // Fall back safely to defaults if stored JSON is malformed
  }
  return { ...DEFAULT_CUSTOMIZATION };
}

export async function saveSiteCustomization(
  db: DbClient,
  ownerId: number,
  config: SiteCustomization
): Promise<void> {
  const json = JSON.stringify(config);
  const now = new Date().toISOString();
  const existing = await db.queryOne<{ id: number }>(
    "SELECT id FROM site_customization WHERE owner_id = ? AND version = 'v1' LIMIT 1",
    [ownerId]
  );

  if (existing) {
    await db.execute(
      `UPDATE site_customization
       SET config_json = ?, updated_at = ?
       WHERE id = ? AND owner_id = ?`,
      [json, now, existing.id, ownerId]
    );
  } else {
    await db.execute(
      `INSERT INTO site_customization (owner_id, version, config_json, updated_at) VALUES (?, 'v1', ?, ?)`,
      [ownerId, json, now]
    );
  }
}
