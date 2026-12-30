import { z } from 'zod';
import { DbClient } from '../db/client.js';

export type ThemePresetId =
  | 'studio-gallery'
  | 'nocturne-dark'
  | 'signal-orange'
  | 'blueprint-blue'
  | 'warm-parchment'
  | 'warm-beige'
  | 'acid-mint'
  | 'cobalt-editorial'
  | 'sage-studio'
  | 'crimson-mono'
  | 'bone-navy-lemon'
  | 'charcoal-cherry'
  | 'sage-olive'
  | 'midnight-indigo'
  | 'emerald-noir'
  | 'cyber-cobalt'
  | 'sunset-terracotta'
  | 'nordic-slate'
  | 'obsidian-gold'
  | 'kinetic-electric'
  | 'velvet-oxblood'
  | 'ink-and-coral'
  | 'cobalt-grid'
  | 'acid-lime-brutalist'
  | 'midnight-neon'
  | 'terracotta-clay'
  | 'nordic-mist'
  | 'botanical-sage'
  | 'vault-navy-gold';

export type WeatherModeId = 'fall' | 'snow' | 'rain' | 'cherry-blossom' | 'fireflies';
export type DisplayFontId =
  | 'sf-pro'
  | 'plus-jakarta'
  | 'instrument-serif'
  | 'inter'
  | 'cormorant-garamond'
  | 'archivo-black'
  | 'space-mono'
  | 'jetbrains-mono';
export type MonoFontId = 'sf-pro' | 'jetbrains-mono' | 'space-mono' | 'ibm-plex-mono';
export type BossFontId = 'sf-pro' | 'site-display' | 'site-mono' | 'instrument-serif' | 'space-mono';
export type TubLogoFontId =
  | 'sf-pro'
  | 'sf-rounded'
  | 'plus-jakarta'
  | 'instrument-serif'
  | 'inter'
  | 'cormorant-garamond'
  | 'archivo-black'
  | 'space-mono'
  | 'jetbrains-mono'
  | 'ibm-plex-mono';
export type SpheresPhysicsMode = 'magnet' | 'ballpit' | 'pogo';
export type SpheresRenderStyle = '3d' | '2d';
export type V2LoaderMode = 'liquid' | 'balls-3d' | 'balls-2d';
export type LoaderNumberPosition =
  | 'center'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'bottom-center';
export type LoaderNumberFont =
  | 'helvetica'
  | 'space-mono'
  | 'jetbrains-mono'
  | 'archivo-black'
  | 'instrument-serif'
  | 'plus-jakarta';
export type ObjectListMode = 'flat-circle' | 'cylinder' | 'list';
export type PortraitOutlineStyle = 'none' | 'thin' | 'bold' | 'glow';
export type SlideVisualElement = 'none' | 'circle' | 'spheres' | 'lines' | 'ring' | 'pixel';
export type SlideIconId =
  | 'none'
  | 'layers'
  | 'code'
  | 'cpu'
  | 'award'
  | 'file'
  | 'terminal'
  | 'sparkles'
  | 'globe'
  | 'briefcase'
  | 'mail';

export interface SlideMetaConfig {
  label?: string;
  title?: string;
  description?: string;
  icon?: SlideIconId;
  bgColor?: string;
  accentColor?: string;
  element?: SlideVisualElement;
  doodleUrl?: string;
  doodleAsIcon?: boolean;
  doodleX?: number;
  doodleY?: number;
  doodleScale?: number;
  doodleRotation?: number;
  doodleColor?: string;
  doodleUseTint?: boolean;
  doodleHueDeg?: number;
  doodleOpacity?: number;
  useHanddrawnArt?: boolean;
  hideLabel?: boolean;
  hideTitle?: boolean;
  hideDescription?: boolean;
  hideIcon?: boolean;
  hideDecoration?: boolean;
  hidePrimaryElement?: boolean;
  hideSecondaryElement?: boolean;
  extraCtaText?: string;
  extraCtaUrl?: string;
}

export interface CustomSlideItem {
  id: string;
  label: string;
  title: string;
  body: string;
  accentColor: string;
  linkUrl: string;
  icon?: SlideIconId;
  bgColor?: string;
  element?: SlideVisualElement;
}

export interface ArchivedSlideRecord {
  id: string;
  deletedAt: string;
  kind: 'builtin' | 'custom';
  previousIndex?: number;
  meta?: SlideMetaConfig;
  customSlide?: CustomSlideItem;
}

export interface AchievementItemV2 {
  id: string;
  text: string;
  imageUrl?: string;
  linkUrl?: string;
  linkLabel?: string;
}

export const DEFAULT_SLIDE_ORDER_V2: string[] = [
  'bio',
  'experience',
  'projects',
  'academics',
  'credentials',
  'skills',
  'resume',
  'contact',
  'manifesto',
];

export const DEFAULT_HERO_NAME_DRAWINGS_V2: string[] = [
  '/doodles/name-neat.png',
  '/doodles/name-bold.png',
  '/doodles/name-3.png',
  '/doodles/name-4.png',
  '/doodles/name-5.png',
  '/doodles/name-6.png',
  '/doodles/name-7.png',
  '/doodles/name-8.png',
  '/doodles/signature.png',
];

export const DEFAULT_HANDDRAWN_BALL_SPRITES_V2: string[] = [
  '/doodles/balls/ball-1.png',
  '/doodles/balls/ball-2.png',
  '/doodles/balls/ball-3.png',
  '/doodles/balls/ball-4.png',
  '/doodles/balls/ball-5.png',
  '/doodles/balls/ball-6.png',
  '/doodles/balls/ball-7.png',
  '/doodles/balls/ball-8.png',
  '/doodles/balls/ball-9.png',
  '/doodles/balls/ball-10.png',
];

export const DEFAULT_HANDDRAWN_BALL_LOGOS_V2: string[] = [
  '/doodles/ball-logos/java.png',
  '/doodles/ball-logos/c.png',
  '/doodles/ball-logos/cpp.png',
  '/doodles/ball-logos/python.png',
  '/doodles/ball-logos/react.png',
  '/doodles/ball-logos/sql.png',
  '/doodles/ball-logos/swift.png',
];

export const DEFAULT_ACHIEVEMENTS_V2: AchievementItemV2[] = [
  {
    id: 'ach-dbhps',
    text: 'India book of records by completing all 8 levels of DBHPS at age 11',
    imageUrl: '',
    linkUrl: '',
    linkLabel: '',
  },
  {
    id: 'ach-martial-chess',
    text: 'Competed in Chess & Karate at National Level (2nd in State Karate; 1st in AP Inter-School Taekwondo)',
    imageUrl: '',
    linkUrl: '',
    linkLabel: '',
  },
  {
    id: 'ach-olympiad',
    text: 'Selected for International Olympiad & state-level quizzes',
    imageUrl: '',
    linkUrl: '',
    linkLabel: '',
  },
  {
    id: 'ach-marathon',
    text: 'Completed 10K marathon at 8:12/km pace',
    imageUrl: '',
    linkUrl: '',
    linkLabel: '',
  },
];

export interface SiteCustomizationConfigV2 {
  themePreset: ThemePresetId;
  colors: {
    bgColor: string;
    surfaceColor: string;
    inkColor: string;
    mutedInkColor: string;
    borderColor: string;
    accentColor: string;
    ballPrimaryColor: string;
    ballSecondaryColor: string;
    ballAccentColor: string;
    tubColor: string;
    loaderBgColor?: string;
  };
  typography: {
    displayFont: DisplayFontId;
    monoFont: MonoFontId;
    bossFont: BossFontId;
    tubLogoFont: TubLogoFontId;
    heroScaleRem: number;
    gridGutterPx: number;
  };
  copy: {
    navBrand: string;
    tubLogoText: string;
    heroEyebrow: string;
    heroTitlePrimary: string;
    heroTitleItalic: string;
    heroBioLines: string;
    heroSubtitle: string;
    practiceEyebrow: string;
    practiceRole: string;
    practiceOrg: string;
    practicePeriod: string;
    practiceSummary: string;
    projectsEyebrow: string;
    projectsHeading: string;
    academicsEyebrow: string;
    academicsHeading: string;
    credentialsEyebrow: string;
    skillsEyebrow: string;
    skillsHeading: string;
    footerHeadline: string;
    footerSubcopy: string;
    availabilityLabel: string;
  };
  links: {
    githubUrl: string;
    linkedinUrl: string;
    instagramUrl: string;
    xUrl: string;
    websiteUrl: string;
    leetcodeUrl: string;
    kaggleUrl: string;
    codeforcesUrl: string;
  };
  skills: {
    languages: string;
    systemsAndWeb: string;
    aiAndData: string;
    competitiveProgramming: string;
    categoryLabels?: {
      languages?: string;
      fullStack?: string;
      coreMl?: string;
    };
    achievements?: AchievementItemV2[];
  };
  layout: {
    enablePhysicsBalls: boolean;
    physicsBallCount: number;
    physicsCursorForce: number;
    showGridCrosshairs: boolean;
    enableUiSound: boolean;
    showPortrait: boolean;
    showAvailabilityBadge: boolean;
    showResumeButton: boolean;
    turntableRadius: number;
    turntableAngleDeg: number;
    turntableStiffness: number;
    turnZoomRatio: number;
    magneticSnap: boolean;
    cardWidth: number;
    cardHeight: number;
    slideOrder: string[];
    customSlides: CustomSlideItem[];
    slideMeta: Record<string, SlideMetaConfig>;
    archivedSlides?: ArchivedSlideRecord[];
    fullscreenSlides: boolean;
    slideFocusZoomPct: number;
    enableBackgroundSpheres: boolean;
    enableBallLogos: boolean;
    useHanddrawnBalls?: boolean;
    useHanddrawnBallLogos?: boolean;
    ballCustomColors?: string[];
    spheresPhysicsMode: SpheresPhysicsMode;
    spheresRenderStyle: SpheresRenderStyle;
    v2LoaderMode?: V2LoaderMode;
    loaderNumberPosition?: LoaderNumberPosition;
    loaderNumberPlacement?: LoaderNumberPosition;
    loaderNumberFont?: LoaderNumberFont;
    loaderShowLogoAnimation?: boolean;
    loaderWaterBlurPx?: number;
    loaderNumberSizePx?: number;
    loaderNumberRotation?: number;
    loaderNumberColor?: string;
    loaderLogoUrl?: string;
    loaderLogoScale?: number;
    loaderLogoRotation?: number;
    loaderLogoColor?: string;
    loaderLogoX?: number;
    loaderLogoY?: number;
    loaderCaptionText?: string;
    loaderCaptionPlacement?: LoaderNumberPosition;
    loaderCaptionFont?: LoaderNumberFont;
    loaderCaptionSizePx?: number;
    loaderCaptionRotation?: number;
    loaderCaptionColor?: string;
    heroSubText?: string;
    heroSubX?: number;
    heroSubY?: number;
    heroSubScale?: number;
    heroSubAlign?: 'left' | 'center' | 'right';
    useHanddrawnTheme?: boolean;
    soundButtonStyle?: 'circled' | 'icon' | 'minimal';
    soundButtonScale?: number;
    soundButtonRotation?: number;
    soundButtonColor?: string;
    v3SkinOverlay?: {
      hat: boolean;
      jacket: boolean;
      sleeves: boolean;
      pants: boolean;
    };
    v3SlideOrder?: string[];
    v3SlideMeta?: Record<string, SlideMetaConfig>;
    v3IslandSlideMap?: Record<string, string>;
    enableSandClockProgress: boolean;
    spheresCount: number;
    spheresOpacity: number;
    spheresSeed: number;
    tubSides: number;
    enableViscousCursor: boolean;
    enableLandingIntro: boolean;
    wallpaperOpacity: number;
    enableWeatherEffects: boolean;
    weatherMode: WeatherModeId;
    weatherIntensity: number;
    weatherGlowIntensity: number;
    weatherAmbientGlow: boolean;
    adaptiveImageRatio?: boolean;
    enableTubGyro?: boolean;
    portraitOutline?: PortraitOutlineStyle;
    portraitOutlineColor?: string;
    objectListMode?: ObjectListMode;
    dialRadiusProjects?: number;
    dialRadiusCredentials?: number;
    dialRadiusAcademics?: number;
    dialCardForwardZ?: number;
    heroTextAlign?: 'left' | 'center' | 'right';
    scrollAnimationMode?: 'normal' | 'rubber-band' | 'inertia-glide' | 'snap-detent';
  };
  assets: {
    portraitUrl: string;
    portraitOffsetX: number;
    portraitOffsetY: number;
    portraitScale: number;
    portraitLinkUrl: string;
    bannerUrl: string;
    backgroundWallpaperUrl: string;
    resumePdfUrl: string;
    tubLogoUrl: string;
    v3SkinUrl?: string;
    v3Backgrounds?: {
      spring?: string;
      rainy?: string;
      fall?: string;
      snow?: string;
      summer?: string;
      night?: string;
    };
    skillLogos: string[];
    bakedSkillLogos?: Record<string, string>;
    heroNameDrawings?: string[];
    customAnimations?: Array<{ id: string; label: string; url: string }>;
    customBallSprites?: string[];
    experienceImageUrl?: string;
    srmLogoUrl?: string;
    interLogoUrl?: string;
    schoolLogoUrl?: string;
    semesterLogoUrls?: Record<string, string>;
    imageAdjustments?: Record<string, { offsetX: number; offsetY: number; scale: number }>;
  };
}

export const DEFAULT_SITE_CUSTOMIZATION_V2: SiteCustomizationConfigV2 = {
  themePreset: 'studio-gallery',
  colors: {
    bgColor: '#ededed',
    surfaceColor: '#ffffff',
    inkColor: '#171717',
    mutedInkColor: '#6f6f6f',
    borderColor: '#e8e8e8',
    accentColor: '#ffff02',
    ballPrimaryColor: '#ff6100',
    ballSecondaryColor: '#056ff7',
    ballAccentColor: '#ff484c',
    tubColor: '#0e2249',
    loaderBgColor: '',
  },
  typography: {
    displayFont: 'sf-pro',
    monoFont: 'sf-pro',
    bossFont: 'sf-pro',
    tubLogoFont: 'sf-pro',
    heroScaleRem: 5.3,
    gridGutterPx: 32,
  },
  copy: {
    navBrand: 'KARTHIKEYA.G',
    tubLogoText: 'GK.',
    heroEyebrow: 'FULL-STACK & AI/COMPUTER VISION ENGINEERING',
    heroTitlePrimary: 'Karthikeya',
    heroTitleItalic: 'Ganugula',
    heroBioLines:
      'Karthikeya Ganugula\nis an engineering\nundergrad at\nSRM University AP\nbuilding full-stack\nand AI/CV systems.',
    heroSubtitle:
      'Computer Science undergraduate at SRM University AP building full-stack web applications and AI/computer-vision systems end to end — from PyTorch and TensorFlow.js models to deployed React, Next.js and Flask products.',
    practiceEyebrow: 'Work Experience',
    practiceRole: 'AI/ML & Computer Vision Intern',
    practiceOrg: 'Forest Ecology Lab, SRMAP, Amaravati',
    practicePeriod: 'MAY 2026 — AUG 2026',
    practiceSummary:
      'Built an AI-assisted tree measurement system estimating tree height, DBH and above-ground biomass from mobile camera and sensor data. Implemented computer vision object detection, multi-frame sensor fusion with confidence scoring, and client-side 3D point-cloud visualization deployed for mobile performance on Vercel.',
    projectsEyebrow: 'Projects',
    projectsHeading: 'Selected engineering systems & applied vision builds',
    academicsEyebrow: 'Academics',
    academicsHeading: 'SRM University AP & foundational education',
    credentialsEyebrow: 'Credentials',
    skillsEyebrow: 'Skills & Achievements',
    skillsHeading: 'Technical stack, tooling & achievements',
    footerHeadline:
      'Make it fast. Make it resilient. Make it intelligent. Make it end to end. Make it production-grade.',
    footerSubcopy:
      'Seeking a software engineering, full-stack, or AI/ML internship to contribute to real, production-grade projects.',
    availabilityLabel: 'OPEN TO SWE & AI/ML INTERNSHIPS',
  },
  links: {
    githubUrl: '',
    linkedinUrl: '',
    instagramUrl: '',
    xUrl: '',
    websiteUrl: '',
    leetcodeUrl: '',
    kaggleUrl: '',
    codeforcesUrl: '',
  },
  skills: {
    languages: 'Python, JavaScript, TypeScript, Java, C',
    systemsAndWeb:
      'React, Next.js, Tailwind CSS, HTML5, CSS, Apache ECharts, Node.js, Express, Flask, MongoDB, Supabase, Neo4j, Git, GitHub, Vercel, Docker, Vitest, VS Code',
    aiAndData:
      'PyTorch, TensorFlow / TensorFlow.js, OpenCV, Computer Vision, Machine Learning, Prompt Design, Data Structures, Algorithms, UI/UX Design, Adobe After Effects',
    competitiveProgramming:
      'Competed in Chess & Karate at National Level (2nd in State Karate; 1st in AP Inter-School Taekwondo) | Completed all 8 levels of Hindi exams by age 11 (India Book of Records) | Selected for International Olympiad & state-level quizzes | Completed 10K marathon at 8:12/km pace',
    categoryLabels: {
      languages: 'Languages',
      fullStack: 'Full Stack',
      coreMl: 'Core + ML',
    },
    achievements: DEFAULT_ACHIEVEMENTS_V2,
  },
  layout: {
    enablePhysicsBalls: true,
    physicsBallCount: 18,
    physicsCursorForce: 1.0,
    showGridCrosshairs: false,
    enableUiSound: false,
    showPortrait: true,
    showAvailabilityBadge: true,
    showResumeButton: true,
    turntableRadius: 2400,
    turntableAngleDeg: 32,
    turntableStiffness: 260,
    turnZoomRatio: 0.78,
    magneticSnap: true,
    cardWidth: 1200,
    cardHeight: 720,
    slideOrder: [...DEFAULT_SLIDE_ORDER_V2],
    customSlides: [],
    slideMeta: {},
    archivedSlides: [],
    fullscreenSlides: false,
    slideFocusZoomPct: 74,
    enableBackgroundSpheres: true,
    enableBallLogos: true,
    useHanddrawnBalls: true,
    useHanddrawnBallLogos: true,
    ballCustomColors: [],
    spheresPhysicsMode: 'magnet',
    spheresRenderStyle: '3d',
    v2LoaderMode: 'liquid',
    loaderNumberPlacement: 'bottom-right',
    loaderShowLogoAnimation: true,
    loaderWaterBlurPx: 1.8,
    loaderNumberSizePx: 216,
    loaderNumberRotation: 0,
    loaderNumberColor: '',
    loaderLogoUrl: '/doodles/logo-animation.png',
    loaderLogoScale: 1,
    loaderLogoRotation: 0,
    loaderLogoColor: '',
    loaderLogoX: 50,
    loaderLogoY: 48,
    loaderCaptionText: 'all elements are hand-drawn',
    loaderCaptionPlacement: 'bottom-center',
    loaderCaptionFont: 'helvetica',
    loaderCaptionSizePx: 14,
    loaderCaptionRotation: 0,
    loaderCaptionColor: '',
    heroSubText: 'CS Undergrad',
    heroSubX: 4.8,
    heroSubY: 36,
    heroSubScale: 1,
    heroSubAlign: 'left',
    useHanddrawnTheme: true,
    soundButtonStyle: 'circled',
    soundButtonScale: 1,
    soundButtonRotation: 0,
    soundButtonColor: '',
    enableSandClockProgress: true,
    spheresCount: 16,
    spheresOpacity: 0.78,
    spheresSeed: 2026,
    tubSides: 8,
    enableViscousCursor: true,
    enableLandingIntro: true,
    wallpaperOpacity: 0.48,
    enableWeatherEffects: false,
    weatherMode: 'fall',
    weatherIntensity: 1.1,
    weatherGlowIntensity: 1.2,
    weatherAmbientGlow: true,
    adaptiveImageRatio: true,
    enableTubGyro: true,
    portraitOutline: 'thin',
    portraitOutlineColor: '',
    objectListMode: 'flat-circle',
    dialRadiusProjects: 290,
    dialRadiusCredentials: 340,
    dialRadiusAcademics: 128,
    dialCardForwardZ: 155,
    heroTextAlign: 'left',
    scrollAnimationMode: 'normal',
    loaderNumberPosition: 'center',
    loaderNumberFont: 'helvetica',
    v3SkinOverlay: { hat: true, jacket: true, sleeves: true, pants: true },
    v3SlideOrder: [...DEFAULT_SLIDE_ORDER_V2],
    v3SlideMeta: {},
    v3IslandSlideMap: {
      profile: 'bio',
      projects: 'projects',
      certifications: 'credentials',
      education: 'academics',
      skills: 'experience',
      resume: 'resume',
    },
  },
  assets: {
    v3SkinUrl: '',
    v3Backgrounds: {
      spring: '/textures/v3_4/backgrounds/spring.jpg',
      rainy: '/textures/v3_4/backgrounds/rainy.jpg',
      fall: '/textures/v3_4/backgrounds/fall.jpg',
      snow: '/textures/v3_4/backgrounds/snow.jpg',
      summer: '/textures/v3_4/backgrounds/summer.jpg',
      night: '/textures/v3_4/backgrounds/night.jpg',
    },
    portraitUrl: '',
    portraitOffsetX: 0,
    portraitOffsetY: 0,
    portraitScale: 1,
    portraitLinkUrl: '',
    bannerUrl: '',
    backgroundWallpaperUrl: '',
    resumePdfUrl: '',
    tubLogoUrl: '',
    skillLogos: [...DEFAULT_HANDDRAWN_BALL_LOGOS_V2],
    bakedSkillLogos: {},
    heroNameDrawings: [...DEFAULT_HERO_NAME_DRAWINGS_V2],
    customBallSprites: [...DEFAULT_HANDDRAWN_BALL_SPRITES_V2],
    experienceImageUrl: '',
    srmLogoUrl: '',
    interLogoUrl: '',
    schoolLogoUrl: '',
    semesterLogoUrls: {},
    imageAdjustments: {},
  },
};

const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code like #ffffff');

const safeExternalUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => {
    if (val === '') return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must use http:// or https://');

const safeAssetUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => {
    if (val === '') return true;
    if (/^\/media\/(certificates|projects|logos|site)\/[a-f0-9-]{36}\.(pdf|png|jpg|jpeg|webp|svg)$/.test(val)) {
      return true;
    }
    if (/^\/textures\/v3_4\/(backgrounds|clouds)\/[a-z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(val)) {
      return true;
    }
    if (/^\/doodles\/([a-z0-9_-]+\/)*[a-z0-9_-]+\.(png|jpg|jpeg|webp|webm)$/.test(val)) {
      return true;
    }
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Asset URL must be a valid /media/... path or http(s) URL');

const slideIconSchema = z.enum([
  'none',
  'layers',
  'code',
  'cpu',
  'award',
  'file',
  'terminal',
  'sparkles',
  'globe',
  'briefcase',
  'mail',
]);

const slideElementSchema = z.enum(['none', 'circle', 'spheres', 'lines', 'ring', 'pixel']);

const slideMetaItemSchema = z.object({
  label: z.string().trim().max(80).optional(),
  title: z.string().trim().max(120).optional(),
  description: z.string().trim().max(800).optional(),
  icon: slideIconSchema.optional(),
  bgColor: hexColorSchema.or(z.literal('')).optional(),
  accentColor: hexColorSchema.or(z.literal('')).optional(),
  element: slideElementSchema.optional(),
  doodleUrl: safeAssetUrlSchema.optional(),
  doodleAsIcon: z.boolean().optional(),
  doodleX: z.number().min(-40).max(140).optional(),
  doodleY: z.number().min(-40).max(140).optional(),
  doodleScale: z.number().min(0.15).max(4).optional(),
  doodleRotation: z.number().min(-180).max(180).optional(),
  doodleColor: hexColorSchema.or(z.literal('')).optional(),
  doodleUseTint: z.boolean().optional(),
  doodleHueDeg: z.number().min(-180).max(180).optional(),
  doodleOpacity: z.number().min(0.1).max(1).optional(),
  useHanddrawnArt: z.boolean().optional(),
  hideLabel: z.boolean().optional(),
  hideTitle: z.boolean().optional(),
  hideDescription: z.boolean().optional(),
  hideIcon: z.boolean().optional(),
  hideDecoration: z.boolean().optional(),
  hidePrimaryElement: z.boolean().optional(),
  hideSecondaryElement: z.boolean().optional(),
  extraCtaText: z.string().trim().max(80).optional(),
  extraCtaUrl: safeExternalUrlSchema.optional(),
});

const customSlideItemSchema = z.object({
  id: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1).max(80),
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().max(800).default(''),
  accentColor: hexColorSchema.default('#171717'),
  linkUrl: safeExternalUrlSchema.default(''),
  icon: slideIconSchema.optional(),
  bgColor: hexColorSchema.or(z.literal('')).optional(),
  element: slideElementSchema.optional(),
});

const archivedSlideRecordSchema = z.object({
  id: z.string().trim().min(1).max(64),
  deletedAt: z.string().trim().max(64),
  kind: z.enum(['builtin', 'custom']),
  previousIndex: z.number().int().min(0).max(32).optional(),
  meta: slideMetaItemSchema.optional(),
  customSlide: customSlideItemSchema.optional(),
});

export const customizationV2Schema = z.object({
  themePreset: z.enum([
    'studio-gallery',
    'nocturne-dark',
    'signal-orange',
    'blueprint-blue',
    'warm-parchment',
    'warm-beige',
    'acid-mint',
    'cobalt-editorial',
    'sage-studio',
    'crimson-mono',
    'bone-navy-lemon',
    'charcoal-cherry',
    'sage-olive',
    'midnight-indigo',
    'emerald-noir',
    'cyber-cobalt',
    'sunset-terracotta',
    'nordic-slate',
    'obsidian-gold',
    'kinetic-electric',
    'velvet-oxblood',
    'ink-and-coral',
    'cobalt-grid',
    'acid-lime-brutalist',
    'midnight-neon',
    'terracotta-clay',
    'nordic-mist',
    'botanical-sage',
    'vault-navy-gold',
  ]),
  colors: z.object({
    bgColor: hexColorSchema,
    surfaceColor: hexColorSchema,
    inkColor: hexColorSchema,
    mutedInkColor: hexColorSchema,
    borderColor: hexColorSchema,
    accentColor: hexColorSchema,
    ballPrimaryColor: hexColorSchema,
    ballSecondaryColor: hexColorSchema,
    ballAccentColor: hexColorSchema,
    tubColor: hexColorSchema.default('#0e2249'),
    loaderBgColor: hexColorSchema.or(z.literal('')).optional().default(''),
  }),
  typography: z.object({
    displayFont: z
      .enum([
        'sf-pro',
        'plus-jakarta',
        'instrument-serif',
        'inter',
        'cormorant-garamond',
        'archivo-black',
        'space-mono',
        'jetbrains-mono',
      ])
      .default('sf-pro'),
    monoFont: z.enum(['sf-pro', 'jetbrains-mono', 'space-mono', 'ibm-plex-mono']).default('sf-pro'),
    bossFont: z.enum(['sf-pro', 'site-display', 'site-mono', 'instrument-serif', 'space-mono']).default('sf-pro'),
    tubLogoFont: z
      .enum([
        'sf-pro',
        'sf-rounded',
        'plus-jakarta',
        'instrument-serif',
        'inter',
        'cormorant-garamond',
        'archivo-black',
        'space-mono',
        'jetbrains-mono',
        'ibm-plex-mono',
      ])
      .default('sf-pro'),
    heroScaleRem: z.number().min(3.5).max(14),
    gridGutterPx: z.number().int().min(12).max(96),
  }),
  copy: z.object({
    navBrand: z.string().trim().min(1).max(60),
    tubLogoText: z.string().trim().min(1).max(12).default('GK.'),
    heroEyebrow: z.string().trim().max(140),
    heroTitlePrimary: z.string().trim().min(1).max(80),
    heroTitleItalic: z.string().trim().max(80),
    heroBioLines: z.string().trim().max(400).default(''),
    heroSubtitle: z.string().trim().max(400),
    practiceEyebrow: z.string().trim().max(80),
    practiceRole: z.string().trim().max(140),
    practiceOrg: z.string().trim().max(140),
    practicePeriod: z.string().trim().max(80),
    practiceSummary: z.string().trim().max(1000),
    projectsEyebrow: z.string().trim().max(80),
    projectsHeading: z.string().trim().max(180),
    academicsEyebrow: z.string().trim().max(80),
    academicsHeading: z.string().trim().max(180),
    credentialsEyebrow: z.string().trim().max(80),
    skillsEyebrow: z.string().trim().max(80),
    skillsHeading: z.string().trim().max(180),
    footerHeadline: z.string().trim().max(160),
    footerSubcopy: z.string().trim().max(400),
    availabilityLabel: z.string().trim().max(80),
  }),
  links: z.object({
    githubUrl: safeExternalUrlSchema,
    linkedinUrl: safeExternalUrlSchema,
    instagramUrl: safeExternalUrlSchema.default(''),
    xUrl: safeExternalUrlSchema,
    websiteUrl: safeExternalUrlSchema,
    leetcodeUrl: safeExternalUrlSchema,
    kaggleUrl: safeExternalUrlSchema.default(''),
    codeforcesUrl: safeExternalUrlSchema,
  }),
  skills: z.object({
    languages: z.string().trim().max(600),
    systemsAndWeb: z.string().trim().max(600),
    aiAndData: z.string().trim().max(600),
    competitiveProgramming: z.string().trim().max(600),
    categoryLabels: z
      .object({
        languages: z.string().trim().max(40).optional().default('Languages'),
        fullStack: z.string().trim().max(40).optional().default('Full Stack'),
        coreMl: z.string().trim().max(40).optional().default('Core + ML'),
      })
      .optional()
      .default({ languages: 'Languages', fullStack: 'Full Stack', coreMl: 'Core + ML' }),
    achievements: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(64),
          text: z.string().trim().min(1).max(500),
          imageUrl: safeAssetUrlSchema.optional(),
          linkUrl: safeExternalUrlSchema.optional(),
          linkLabel: z.string().trim().max(80).optional(),
        })
      )
      .max(24)
      .optional()
      .default([...DEFAULT_ACHIEVEMENTS_V2]),
  }),
  layout: z.object({
    enablePhysicsBalls: z.boolean(),
    physicsBallCount: z.number().int().min(1).max(30),
    physicsCursorForce: z.number().min(0.1).max(4),
    showGridCrosshairs: z.boolean(),
    enableUiSound: z.boolean(),
    showPortrait: z.boolean(),
    showAvailabilityBadge: z.boolean(),
    showResumeButton: z.boolean(),
    turntableRadius: z.number().min(1200).max(4500).default(2400),
    turntableAngleDeg: z.number().min(12).max(60).default(32),
    turntableStiffness: z.number().min(80).max(600).default(260),
    turnZoomRatio: z.number().min(0.55).max(1).default(0.78),
    magneticSnap: z.boolean().default(true),
    cardWidth: z.number().int().min(800).max(1600).default(1200),
    cardHeight: z.number().int().min(480).max(1000).default(720),
    slideOrder: z
      .array(z.string().trim().min(1).max(64))
      .min(2)
      .max(16)
      .default([...DEFAULT_SLIDE_ORDER_V2]),
    customSlides: z.array(customSlideItemSchema).max(16).default([]),
    slideMeta: z.record(z.string().trim().min(1).max(64), slideMetaItemSchema).default({}),
    archivedSlides: z.array(archivedSlideRecordSchema).max(40).default([]),
    fullscreenSlides: z.boolean().default(false),
    slideFocusZoomPct: z.number().min(55).max(100).default(74),
    enableBackgroundSpheres: z.boolean().default(true),
    enableBallLogos: z.boolean().default(true),
    useHanddrawnBalls: z.boolean().default(true),
    useHanddrawnBallLogos: z.boolean().default(true),
    ballCustomColors: z.array(hexColorSchema).max(12).optional().default([]),
    spheresPhysicsMode: z.enum(['magnet', 'ballpit', 'pogo']).default('magnet'),
    spheresRenderStyle: z.enum(['3d', '2d']).default('3d'),
    v2LoaderMode: z.enum(['liquid', 'balls-3d', 'balls-2d']).default('liquid'),
    loaderNumberPosition: z
      .enum(['center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'bottom-center'])
      .default('bottom-right'),
    loaderNumberPlacement: z
      .enum(['center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'bottom-center'])
      .default('bottom-right'),
    loaderNumberFont: z
      .enum(['helvetica', 'space-mono', 'jetbrains-mono', 'archivo-black', 'instrument-serif', 'plus-jakarta'])
      .default('helvetica'),
    loaderShowLogoAnimation: z.boolean().default(true),
    loaderWaterBlurPx: z.number().min(0).max(20).default(1.8),
    loaderNumberSizePx: z.number().min(32).max(360).default(216),
    loaderNumberRotation: z.number().min(-180).max(180).default(0),
    loaderNumberColor: hexColorSchema.or(z.literal('')).optional().default(''),
    loaderLogoUrl: safeAssetUrlSchema.default('/doodles/logo-animation.png'),
    loaderLogoScale: z.number().min(0.25).max(3).default(1),
    loaderLogoRotation: z.number().min(-180).max(180).default(0),
    loaderLogoColor: hexColorSchema.or(z.literal('')).optional().default(''),
    loaderLogoX: z.number().min(5).max(95).default(50),
    loaderLogoY: z.number().min(5).max(95).default(48),
    loaderCaptionText: z.string().trim().max(180).default('all elements are hand-drawn'),
    loaderCaptionPlacement: z
      .enum(['center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'bottom-center'])
      .default('bottom-center'),
    loaderCaptionFont: z
      .enum(['helvetica', 'space-mono', 'jetbrains-mono', 'archivo-black', 'instrument-serif', 'plus-jakarta'])
      .default('helvetica'),
    loaderCaptionSizePx: z.number().min(8).max(48).default(14),
    loaderCaptionRotation: z.number().min(-180).max(180).default(0),
    loaderCaptionColor: hexColorSchema.or(z.literal('')).optional().default(''),
    heroSubText: z.string().trim().max(120).default('CS Undergrad'),
    heroSubX: z.number().min(0).max(90).default(4.8),
    heroSubY: z.number().min(0).max(90).default(36),
    heroSubScale: z.number().min(0.4).max(2.5).default(1),
    heroSubAlign: z.enum(['left', 'center', 'right']).default('left'),
    useHanddrawnTheme: z.boolean().default(true),
    soundButtonStyle: z.enum(['circled', 'icon', 'minimal']).default('circled'),
    soundButtonScale: z.number().min(0.5).max(2.2).default(1),
    soundButtonRotation: z.number().min(-180).max(180).default(0),
    soundButtonColor: hexColorSchema.or(z.literal('')).optional().default(''),
    v3SkinOverlay: z
      .object({
        hat: z.boolean().default(true),
        jacket: z.boolean().default(true),
        sleeves: z.boolean().default(true),
        pants: z.boolean().default(true),
      })
      .default({ hat: true, jacket: true, sleeves: true, pants: true }),
    v3SlideOrder: z.array(z.string().trim().max(48)).min(2).max(16).default([...DEFAULT_SLIDE_ORDER_V2]),
    v3SlideMeta: z.record(z.string(), slideMetaItemSchema).optional().default({}),
    v3IslandSlideMap: z
      .record(z.string().trim().max(32), z.string().trim().max(48))
      .default({
        profile: 'bio',
        projects: 'projects',
        certifications: 'credentials',
        education: 'academics',
        skills: 'experience',
        resume: 'resume',
      }),
    enableSandClockProgress: z.boolean().default(true),
    spheresCount: z.number().int().min(4).max(32).default(16),
    spheresOpacity: z.number().min(0.15).max(1).default(0.78),
    spheresSeed: z.number().int().min(1).max(9999999).default(2026),
    tubSides: z.number().int().min(4).max(16).default(8),
    enableViscousCursor: z.boolean().default(true),
    enableLandingIntro: z.boolean().default(true),
    wallpaperOpacity: z.number().min(0.1).max(1).default(0.48),
    enableWeatherEffects: z.boolean().default(false),
    weatherMode: z
      .enum(['fall', 'snow', 'rain', 'cherry-blossom', 'fireflies'])
      .default('fall'),
    weatherIntensity: z.number().min(0.3).max(2.0).default(1.1),
    weatherGlowIntensity: z.number().min(0.2).max(2.0).default(1.2),
    weatherAmbientGlow: z.boolean().default(true),
    adaptiveImageRatio: z.boolean().default(true),
    enableTubGyro: z.boolean().default(true),
    portraitOutline: z.enum(['none', 'thin', 'bold', 'glow']).default('thin'),
    portraitOutlineColor: hexColorSchema.or(z.literal('')).default(''),
    objectListMode: z.enum(['flat-circle', 'cylinder', 'list']).default('flat-circle'),
    dialRadiusProjects: z.number().min(100).max(620).default(290),
    dialRadiusCredentials: z.number().min(100).max(620).default(340),
    dialRadiusAcademics: z.number().min(100).max(620).default(220),
    dialCardForwardZ: z.number().min(0).max(260).default(155),
    heroTextAlign: z.enum(['left', 'center', 'right']).default('left'),
    scrollAnimationMode: z.enum(['normal', 'rubber-band', 'inertia-glide', 'snap-detent']).default('normal'),
  }),
  assets: z.object({
    portraitUrl: safeAssetUrlSchema,
    v3SkinUrl: safeAssetUrlSchema.default(''),
    v3Backgrounds: z
      .object({
        spring: safeAssetUrlSchema.default('/textures/v3_4/backgrounds/spring.jpg'),
        rainy: safeAssetUrlSchema.default('/textures/v3_4/backgrounds/rainy.jpg'),
        fall: safeAssetUrlSchema.default('/textures/v3_4/backgrounds/fall.jpg'),
        snow: safeAssetUrlSchema.default('/textures/v3_4/backgrounds/snow.jpg'),
        summer: safeAssetUrlSchema.default('/textures/v3_4/backgrounds/summer.jpg'),
        night: safeAssetUrlSchema.default('/textures/v3_4/backgrounds/night.jpg'),
      })
      .default({
        spring: '/textures/v3_4/backgrounds/spring.jpg',
        rainy: '/textures/v3_4/backgrounds/rainy.jpg',
        fall: '/textures/v3_4/backgrounds/fall.jpg',
        snow: '/textures/v3_4/backgrounds/snow.jpg',
        summer: '/textures/v3_4/backgrounds/summer.jpg',
        night: '/textures/v3_4/backgrounds/night.jpg',
      }),
    portraitOffsetX: z.number().min(-60).max(60).default(0),
    portraitOffsetY: z.number().min(-60).max(60).default(0),
    portraitScale: z.number().min(0.4).max(2.2).default(1),
    portraitLinkUrl: safeExternalUrlSchema.default(''),
    bannerUrl: safeAssetUrlSchema,
    backgroundWallpaperUrl: safeAssetUrlSchema.default(''),
    resumePdfUrl: safeAssetUrlSchema,
    tubLogoUrl: safeAssetUrlSchema.default(''),
    skillLogos: z.array(safeAssetUrlSchema).max(24).default([...DEFAULT_HANDDRAWN_BALL_LOGOS_V2]),
    bakedSkillLogos: z.record(z.string().trim().max(500), safeAssetUrlSchema).default({}),
    heroNameDrawings: z.array(safeAssetUrlSchema).max(16).optional().default([...DEFAULT_HERO_NAME_DRAWINGS_V2]),
    customAnimations: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(64),
          label: z.string().trim().min(1).max(80),
          url: safeAssetUrlSchema,
        })
      )
      .max(24)
      .optional()
      .default([]),
    customBallSprites: z.array(safeAssetUrlSchema).max(20).optional().default([...DEFAULT_HANDDRAWN_BALL_SPRITES_V2]),
    experienceImageUrl: safeAssetUrlSchema.default(''),
    srmLogoUrl: safeAssetUrlSchema.default(''),
    interLogoUrl: safeAssetUrlSchema.default(''),
    schoolLogoUrl: safeAssetUrlSchema.default(''),
    semesterLogoUrls: z.record(z.string().trim().max(24), safeAssetUrlSchema).default({}),
    imageAdjustments: z
      .record(
        z.string().trim().max(48),
        z.object({
          offsetX: z.number().min(-60).max(60).default(0),
          offsetY: z.number().min(-60).max(60).default(0),
          scale: z.number().min(0.4).max(2.2).default(1),
        })
      )
      .default({}),
  }),
});

export function parseCustomizationV2Json(
  raw: string | undefined
): SiteCustomizationConfigV2 {
  if (!raw) return structuredClone(DEFAULT_SITE_CUSTOMIZATION_V2);
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const legacyPresetMap: Record<string, string> = {
      'rauno-gallery': 'studio-gallery',
      'rauno-dark': 'nocturne-dark',
      'rauno-orange': 'signal-orange',
      'rauno-blueprint': 'blueprint-blue',
    };
    const rawPreset = typeof parsed.themePreset === 'string' ? parsed.themePreset : '';
    const mappedPreset = legacyPresetMap[rawPreset] ?? rawPreset;
    const merged = {
      ...DEFAULT_SITE_CUSTOMIZATION_V2,
      ...parsed,
      themePreset: mappedPreset || DEFAULT_SITE_CUSTOMIZATION_V2.themePreset,
      colors: { ...DEFAULT_SITE_CUSTOMIZATION_V2.colors, ...((parsed.colors as object) ?? {}) },
      typography: { ...DEFAULT_SITE_CUSTOMIZATION_V2.typography, ...((parsed.typography as object) ?? {}) },
      copy: { ...DEFAULT_SITE_CUSTOMIZATION_V2.copy, ...((parsed.copy as object) ?? {}) },
      links: { ...DEFAULT_SITE_CUSTOMIZATION_V2.links, ...((parsed.links as object) ?? {}) },
      skills: { ...DEFAULT_SITE_CUSTOMIZATION_V2.skills, ...((parsed.skills as object) ?? {}) },
      layout: { ...DEFAULT_SITE_CUSTOMIZATION_V2.layout, ...((parsed.layout as object) ?? {}) },
      assets: { ...DEFAULT_SITE_CUSTOMIZATION_V2.assets, ...((parsed.assets as object) ?? {}) },
    };
    const validated = customizationV2Schema.safeParse(merged);
    if (validated.success) {
      const cfg = validated.data;
      const archivedIds = new Set((cfg.layout.archivedSlides ?? []).map((a) => a.id));
      if (!cfg.layout.slideOrder.includes('skills') && !archivedIds.has('skills')) {
        const contactIdx = cfg.layout.slideOrder.indexOf('contact');
        const nextOrder = [...cfg.layout.slideOrder];
        if (contactIdx >= 0) nextOrder.splice(contactIdx, 0, 'skills');
        else nextOrder.push('skills');
        cfg.layout.slideOrder = nextOrder;
      }
      return cfg;
    }
  } catch {
    // Fall back safely to V2 defaults
  }
  return structuredClone(DEFAULT_SITE_CUSTOMIZATION_V2);
}

export async function getSiteCustomizationV2(
  db: DbClient,
  ownerId?: number
): Promise<SiteCustomizationConfigV2> {
  const row =
    ownerId !== undefined
      ? await db.queryOne<{ config_json: string }>(
          "SELECT config_json FROM site_customization WHERE owner_id = ? AND version = 'v2' LIMIT 1",
          [ownerId]
        )
      : await db.queryOne<{ config_json: string }>(
          "SELECT config_json FROM site_customization WHERE version = 'v2' ORDER BY id ASC LIMIT 1"
        );
  return parseCustomizationV2Json(row?.config_json);
}

export async function saveSiteCustomizationV2(
  db: DbClient,
  ownerId: number,
  config: SiteCustomizationConfigV2
): Promise<void> {
  const json = JSON.stringify(config);
  const now = new Date().toISOString();
  const existing = await db.queryOne<{ id: number }>(
    "SELECT id FROM site_customization WHERE owner_id = ? AND version = 'v2' LIMIT 1",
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
      `INSERT INTO site_customization (owner_id, version, config_json, updated_at) VALUES (?, 'v2', ?, ?)`,
      [ownerId, json, now]
    );
  }
}
