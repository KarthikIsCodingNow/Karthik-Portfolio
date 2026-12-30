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

export type BuiltinSlideId =
  | 'bio'
  | 'experience'
  | 'projects'
  | 'academics'
  | 'credentials'
  | 'skills'
  | 'resume'
  | 'contact'
  | 'manifesto';

export interface AchievementItem {
  id: string;
  text: string;
  imageUrl?: string;
  linkUrl?: string;
  linkLabel?: string;
}

export const DEFAULT_HERO_NAME_DRAWINGS: string[] = [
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

export const DEFAULT_ANIMATION_PRESETS: Array<{ id: string; label: string; url: string }> = [
  { id: 'logo-2-0', label: 'GK Smooth 2.0 (90fps Loop)', url: '/doodles/logo-smooth-2.0.png' },
  { id: 'logo-anim', label: 'GK Current Logo Anim', url: '/doodles/logo-animation.png' },
  { id: 'quote-work', label: 'Manifesto "work." Kinetic', url: '/doodles/quote-work.png' },
  { id: 'quote-beautiful', label: 'Manifesto "beautiful" Twinkle', url: '/doodles/quote-beautiful.png' },
];

export const DEFAULT_HANDDRAWN_BALL_SPRITES: string[] = [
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

export const DEFAULT_HANDDRAWN_BALL_LOGOS: string[] = [
  '/doodles/ball-logos/java.png',
  '/doodles/ball-logos/c.png',
  '/doodles/ball-logos/cpp.png',
  '/doodles/ball-logos/python.png',
  '/doodles/ball-logos/react.png',
  '/doodles/ball-logos/sql.png',
  '/doodles/ball-logos/swift.png',
];

export const DEFAULT_ACHIEVEMENTS: AchievementItem[] = [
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

export type SlideId = string;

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

export interface DoodleCatalogItem {
  id: string;
  label: string;
  url: string;
  category: 'slides' | 'identity' | 'contact' | 'ui';
}

export const DOODLE_ASSET_CATALOG: readonly DoodleCatalogItem[] = [
  { id: 'projects', label: 'Projects Triangle', url: '/doodles/projects.png', category: 'slides' },
  { id: 'academics', label: 'Academia Books', url: '/doodles/academics.png', category: 'slides' },
  { id: 'credentials', label: 'Credentials Key', url: '/doodles/credentials.png', category: 'slides' },
  { id: 'skills-achievements', label: 'Skills & Achievements Banner', url: '/doodles/skills-achievements-banner.png', category: 'slides' },
  { id: 'resume', label: 'Résumé Scroll', url: '/doodles/resume.png', category: 'slides' },
  { id: 'last-slide-quote', label: 'Work / Beautiful Quote', url: '/doodles/last-slide-quote.png', category: 'slides' },
  { id: 'beautiful', label: 'Beautiful Script', url: '/doodles/beautiful.png', category: 'slides' },
  { id: 'logo-box', label: 'GK. Framed Box', url: '/doodles/logo-box.png', category: 'identity' },
  { id: 'logo-animation', label: 'GK Animated Logo (2.0)', url: '/doodles/logo-animation.png', category: 'identity' },
  { id: 'logo-smooth-2', label: 'GK Smooth 2.0 Anim', url: '/doodles/logo-smooth-2.0.png', category: 'identity' },
  { id: 'me', label: 'me (Red Script)', url: '/doodles/me.png', category: 'identity' },
  { id: 'arrow', label: 'Arrow (Red Curved)', url: '/doodles/arrow.png', category: 'identity' },
  { id: 'name-neat', label: 'Name (Neat)', url: '/doodles/name-neat.png', category: 'identity' },
  { id: 'name-bold', label: 'Name (Bold)', url: '/doodles/name-bold.png', category: 'identity' },
  { id: 'name-3', label: 'Name (Calligraphy)', url: '/doodles/name-3.png', category: 'identity' },
  { id: 'name-4', label: 'Name (Geometric Caps)', url: '/doodles/name-4.png', category: 'identity' },
  { id: 'name-5', label: 'Name (Flow Cursive)', url: '/doodles/name-5.png', category: 'identity' },
  { id: 'name-6', label: 'Name (Clean Caps)', url: '/doodles/name-6.png', category: 'identity' },
  { id: 'name-7', label: 'Name (Connected)', url: '/doodles/name-7.png', category: 'identity' },
  { id: 'name-8', label: 'Name (Grey Brush)', url: '/doodles/name-8.png', category: 'identity' },
  { id: 'quote-work', label: 'Work Kinetic APNG', url: '/doodles/quote-work.png', category: 'slides' },
  { id: 'quote-beautiful', label: 'Beautiful Twinkle APNG', url: '/doodles/quote-beautiful.png', category: 'slides' },
  { id: 'signature', label: 'Signature Script', url: '/doodles/signature.png', category: 'identity' },
  { id: 'name-signature', label: 'Name + Signature Stack', url: '/doodles/name-signature.png', category: 'identity' },
  { id: 'github', label: 'GitHub Kitty', url: '/doodles/github.png', category: 'contact' },
  { id: 'instagram', label: 'Instagram Camera', url: '/doodles/instagram.png', category: 'contact' },
  { id: 'linkedin', label: 'LinkedIn Watercolor', url: '/doodles/linkedin.png', category: 'contact' },
  { id: 'leetcode', label: 'LeetCode Emblem', url: '/doodles/leetcode.png', category: 'contact' },
  { id: 'kaggle', label: 'Kaggle Paint', url: '/doodles/kaggle.png', category: 'contact' },
  { id: 'mail', label: 'Mail Wax Envelope', url: '/doodles/mail.png', category: 'contact' },
  { id: 'phone', label: 'Phone Handset', url: '/doodles/phone.png', category: 'contact' },
  { id: 'click-here', label: 'Click Here Water', url: '/doodles/click-here.png', category: 'ui' },
  { id: 'sound-on-btn', label: 'Sound On (Circle)', url: '/doodles/sound-on-button.png', category: 'ui' },
  { id: 'sound-on-icon', label: 'Sound On (Horn)', url: '/doodles/sound-on-icon.png', category: 'ui' },
  { id: 'sound-off-btn', label: 'Sound Off (Circle)', url: '/doodles/sound-off-button.png', category: 'ui' },
  { id: 'sound-off-icon', label: 'Sound Off (Broken)', url: '/doodles/sound-off-icon.png', category: 'ui' },
];

export const DEFAULT_BUILTIN_SLIDE_DOODLES: Partial<
  Record<
    BuiltinSlideId,
    {
      doodleUrl: string;
      doodleX: number;
      doodleY: number;
      doodleScale: number;
      doodleRotation: number;
      monochrome?: boolean;
      replacesCenterpiece?: boolean;
    }
  >
> = {
  projects: {
    doodleUrl: '/doodles/projects.png',
    doodleX: 50,
    doodleY: 50,
    doodleScale: 2.35,
    doodleRotation: 0,
    replacesCenterpiece: true,
  },
  academics: {
    doodleUrl: '/doodles/academics.png',
    doodleX: 50,
    doodleY: 50,
    doodleScale: 2.65,
    doodleRotation: 0,
    replacesCenterpiece: true,
  },
  credentials: {
    doodleUrl: '/doodles/credentials.png',
    doodleX: 50,
    doodleY: 50,
    doodleScale: 2.5,
    doodleRotation: 0,
    replacesCenterpiece: true,
  },
  skills: {
    doodleUrl: '/doodles/skills-achievements-banner.png',
    doodleX: 50,
    doodleY: 50,
    doodleScale: 1.92,
    doodleRotation: 0,
    replacesCenterpiece: true,
  },
  resume: {
    doodleUrl: '/doodles/resume.png',
    doodleX: 50,
    doodleY: 50,
    doodleScale: 2.4,
    doodleRotation: 0,
    replacesCenterpiece: true,
  },
  manifesto: {
    doodleUrl: '/doodles/last-slide-quote.png',
    doodleX: 50,
    doodleY: 25,
    doodleScale: 3.1,
    doodleRotation: 0,
    replacesCenterpiece: true,
  },
};

export interface ArchivedSlideRecord {
  id: string;
  deletedAt: string;
  kind: 'builtin' | 'custom';
  previousIndex?: number;
  meta?: SlideMetaConfig;
  customSlide?: CustomSlideItem;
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

export const DEFAULT_SLIDE_ORDER: SlideId[] = [
  'bio',
  'projects',
  'academics',
  'credentials',
  'skills',
  'resume',
  'contact',
  'manifesto',
];

export const BUILTIN_SLIDE_BITMAP_ICONS: Partial<Record<BuiltinSlideId, string>> = {
  experience: '/slide-icons/icon_experience_clock.png',
  projects: '/slide-icons/icon_projects_tools.png',
  academics: '/slide-icons/icon_academics_book.png',
  credentials: '/slide-icons/icon_credentials_lock_key.png',
  skills: '/doodles/skills-achievements-banner.png',
  resume: '/slide-icons/icon_resume_paper.png',
  contact: '/slide-icons/icon_contact_mail.png',
};

export function resolveBuiltinSlideDefaults(
  config: SiteCustomizationConfig,
  institution?: string
): Record<BuiltinSlideId, SlideMetaConfig> {
  const fullName = [config.copy.heroTitlePrimary, config.copy.heroTitleItalic]
    .filter(Boolean)
    .join(' ')
    .trim();
  return {
    bio: {
      label: config.copy.heroEyebrow || 'Bio',
      title: fullName || 'Bio',
      description: config.copy.heroBioLines || config.copy.heroSubtitle || '',
      icon: 'sparkles',
      bgColor: config.colors.surfaceColor,
      accentColor: config.colors.accentColor,
      element: 'none',
    },
    experience: {
      label: `${config.copy.practiceEyebrow} — ${config.copy.practiceOrg}`,
      title: 'Lab',
      description: '',
      icon: 'briefcase',
      bgColor: config.colors.surfaceColor,
      accentColor: config.colors.ballPrimaryColor,
      element: 'circle',
    },
    projects: {
      label: config.copy.projectsEyebrow || 'Projects',
      title: 'Projects',
      description: '',
      icon: 'code',
      bgColor: config.colors.surfaceColor,
      accentColor: config.colors.inkColor,
      element: 'none',
    },
    academics: {
      label: `${config.copy.academicsEyebrow} — ${institution || 'SRM University AP'}`,
      title: 'Academics',
      description: '',
      icon: 'layers',
      bgColor: config.colors.surfaceColor,
      accentColor: config.colors.ballSecondaryColor,
      element: 'none',
    },
    credentials: {
      label: config.copy.credentialsEyebrow || 'Credentials',
      title: 'Credentials',
      description: '',
      icon: 'award',
      bgColor: config.colors.surfaceColor,
      accentColor: config.colors.inkColor,
      element: 'none',
    },
    skills: {
      label: config.copy.skillsEyebrow || 'Skills & Achievements',
      title: 'Skills & Achievements',
      description: '',
      icon: 'cpu',
      bgColor: config.colors.surfaceColor,
      accentColor: config.colors.accentColor,
      element: 'none',
    },
    resume: {
      label: 'Resume',
      title: 'Resume',
      description: '',
      icon: 'file',
      bgColor: config.colors.surfaceColor,
      accentColor: config.colors.ballAccentColor,
      element: 'none',
    },
    contact: {
      label: 'Contact',
      title: 'Email',
      description: '',
      icon: 'mail',
      bgColor: config.colors.surfaceColor,
      accentColor: config.colors.inkColor,
      element: 'none',
    },
    manifesto: {
      label: 'Manifesto',
      title: 'Manifesto',
      description: config.copy.footerHeadline,
      icon: 'terminal',
      bgColor: config.colors.accentColor,
      accentColor: '#000000',
      element: 'none',
    },
  };
}

export interface SiteCustomizationConfig {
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
    achievements?: AchievementItem[];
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
    slideOrder: SlideId[];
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
    v3SkinOverlay?: {
      hat: boolean;
      jacket: boolean;
      sleeves: boolean;
      pants: boolean;
    };
    v3SlideOrder?: SlideId[];
    v3SlideMeta?: Record<string, SlideMetaConfig>;
    v3IslandSlideMap?: Record<string, string>;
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

export const THEME_PRESETS: Record<
  ThemePresetId,
  { label: string; description: string; colors: SiteCustomizationConfig['colors'] }
> = {
  'studio-gallery': {
    label: 'Archival Gallery',
    description: 'Neutral #EDEDED gallery canvas, crisp #FFFFFF specimen sheets, and signal #FFFF02 yellow.',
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
    },
  },
  'nocturne-dark': {
    label: 'Nocturne Studio',
    description: 'Deep #161616 gallery canvas with #1C1C1C sheets, crisp light ink, and #FFFF02 signals.',
    colors: {
      bgColor: '#161616',
      surfaceColor: '#1c1c1c',
      inkColor: '#ededed',
      mutedInkColor: '#a0a0a0',
      borderColor: '#2e2e2e',
      accentColor: '#ffff02',
      ballPrimaryColor: '#ff6100',
      ballSecondaryColor: '#056ff7',
      ballAccentColor: '#ff484c',
      tubColor: '#1f222b',
    },
  },
  'signal-orange': {
    label: 'Signal Orange',
    description: 'Crisp #FCFCFC paper canvas paired with vivid #FF6100 orange focus geometry.',
    colors: {
      bgColor: '#fcfcfc',
      surfaceColor: '#ffffff',
      inkColor: '#171717',
      mutedInkColor: '#6f6f6f',
      borderColor: '#e2e2e2',
      accentColor: '#ff6100',
      ballPrimaryColor: '#ffff02',
      ballSecondaryColor: '#171717',
      ballAccentColor: '#056ff7',
      tubColor: '#1a1a1a',
    },
  },
  'blueprint-blue': {
    label: 'Blueprint Blue',
    description: 'Gallery neutral backdrop with #056FF7 primary signal geometry and monochrome cards.',
    colors: {
      bgColor: '#ededed',
      surfaceColor: '#ffffff',
      inkColor: '#171717',
      mutedInkColor: '#6f6f6f',
      borderColor: '#dcdcdc',
      accentColor: '#056ff7',
      ballPrimaryColor: '#ffff02',
      ballSecondaryColor: '#ff6100',
      ballAccentColor: '#ff484c',
      tubColor: '#056ff7',
    },
  },
  'warm-parchment': {
    label: 'Warm Parchment',
    description: 'Editorial cream #F4F1EA backdrop, warm ivory sheets, and terracotta #E54F2F accents.',
    colors: {
      bgColor: '#f4f1ea',
      surfaceColor: '#fffdf9',
      inkColor: '#1a1816',
      mutedInkColor: '#6c655d',
      borderColor: '#e4ddd2',
      accentColor: '#e54f2f',
      ballPrimaryColor: '#1a1816',
      ballSecondaryColor: '#2b5164',
      ballAccentColor: '#90211d',
      tubColor: '#2b5164',
    },
  },
  'warm-beige': {
    label: 'Sandstone Beige',
    description: 'Warm sand #E8DFD1 canvas, cream #F7F3EB sheets, espresso ink, and warm ochre signals.',
    colors: {
      bgColor: '#e8dfd1',
      surfaceColor: '#f7f3eb',
      inkColor: '#26201a',
      mutedInkColor: '#7a6f63',
      borderColor: '#d8cebe',
      accentColor: '#e0a958',
      ballPrimaryColor: '#c9623b',
      ballSecondaryColor: '#3a5d6e',
      ballAccentColor: '#9e3b2b',
      tubColor: '#2c221a',
    },
  },
  'acid-mint': {
    label: 'Acid Signal',
    description: 'Cool concrete #EAECEF backdrop with electric lime-green #00AF3F and #D1FF00 highlights.',
    colors: {
      bgColor: '#eaecef',
      surfaceColor: '#ffffff',
      inkColor: '#111418',
      mutedInkColor: '#5c6470',
      borderColor: '#d9dde3',
      accentColor: '#d1ff00',
      ballPrimaryColor: '#00af3f',
      ballSecondaryColor: '#056ff7',
      ballAccentColor: '#ff484c',
      tubColor: '#111418',
    },
  },
  'cobalt-editorial': {
    label: 'Cobalt Print',
    description: 'Ice-chalk #F0F3F8 paper canvas paired with crisp cobalt #1D4ED8 editorial geometry.',
    colors: {
      bgColor: '#f0f3f8',
      surfaceColor: '#ffffff',
      inkColor: '#0d1b2a',
      mutedInkColor: '#5a687a',
      borderColor: '#d8e0ec',
      accentColor: '#dbeafe',
      ballPrimaryColor: '#1d4ed8',
      ballSecondaryColor: '#0ea5e9',
      ballAccentColor: '#e11d48',
      tubColor: '#0f2557',
    },
  },
  'sage-studio': {
    label: 'Botanical Sage',
    description: 'Muted sage #E2E8E1 backdrop, ivory cards, forest charcoal ink, and chartreuse signals.',
    colors: {
      bgColor: '#e2e8e1',
      surfaceColor: '#fafbf9',
      inkColor: '#1b241e',
      mutedInkColor: '#617065',
      borderColor: '#cdd6cb',
      accentColor: '#c8e055',
      ballPrimaryColor: '#4f7a3d',
      ballSecondaryColor: '#2a6f6b',
      ballAccentColor: '#c44d34',
      tubColor: '#1b2e22',
    },
  },
  'crimson-mono': {
    label: 'Swiss Vermilion',
    description: 'Clean Swiss #F5F5F4 paper with deep #111111 contrast and sharp #E1251B vermilion focus.',
    colors: {
      bgColor: '#f5f5f4',
      surfaceColor: '#ffffff',
      inkColor: '#111111',
      mutedInkColor: '#686868',
      borderColor: '#e2e2e0',
      accentColor: '#ffd4cf',
      ballPrimaryColor: '#e1251b',
      ballSecondaryColor: '#111111',
      ballAccentColor: '#f59e0b',
      tubColor: '#260b0a',
    },
  },
  'bone-navy-lemon': {
    label: 'Bone, Navy & Lemon',
    description: 'Warm bone #F4F0E6 canvas, crisp ivory sheets, deep naval #12244D ink, and zesty lemon #F5E642.',
    colors: {
      bgColor: '#f4f0e6',
      surfaceColor: '#fbf9f2',
      inkColor: '#12244d',
      mutedInkColor: '#566482',
      borderColor: '#e1dccf',
      accentColor: '#f5e642',
      ballPrimaryColor: '#12244d',
      ballSecondaryColor: '#e0a928',
      ballAccentColor: '#2c4c8c',
      tubColor: '#0e1b3b',
    },
  },
  'charcoal-cherry': {
    label: 'Charcoal, Bone & Cherry',
    description: 'Smoked charcoal #18181B canvas, dark slate sheets, bone #F2EFE9 ink, and cherry red #E11D48.',
    colors: {
      bgColor: '#18181b',
      surfaceColor: '#222227',
      inkColor: '#f2efe9',
      mutedInkColor: '#a39f98',
      borderColor: '#32323a',
      accentColor: '#e11d48',
      ballPrimaryColor: '#e11d48',
      ballSecondaryColor: '#f2efe9',
      ballAccentColor: '#fb7185',
      tubColor: '#271219',
    },
  },
  'sage-olive': {
    label: 'Sage, Ink & Olive',
    description: 'Earthy sage #DCE3DA canvas, soft bone sheets, deep forest #141C15 ink, and olive #5A6E31 accents.',
    colors: {
      bgColor: '#dce3da',
      surfaceColor: '#f6f8f4',
      inkColor: '#141c15',
      mutedInkColor: '#536156',
      borderColor: '#c6d0c4',
      accentColor: '#5a6e31',
      ballPrimaryColor: '#5a6e31',
      ballSecondaryColor: '#141c15',
      ballAccentColor: '#8ba352',
      tubColor: '#1a261b',
    },
  },
  'midnight-indigo': {
    label: 'Midnight Indigo',
    description: 'Deep #0B0F1A indigo canvas, #121829 cards, crisp #E8EEF9 ink, and electric #6366F1 indigo.',
    colors: {
      bgColor: '#0b0f1a',
      surfaceColor: '#121829',
      inkColor: '#e8eef9',
      mutedInkColor: '#94a3b8',
      borderColor: '#232c43',
      accentColor: '#6366f1',
      ballPrimaryColor: '#818cf8',
      ballSecondaryColor: '#38bdf8',
      ballAccentColor: '#f472b6',
      tubColor: '#070a12',
    },
  },
  'emerald-noir': {
    label: 'Emerald Noir',
    description: 'Dark obsidian #0C1210 canvas, #131C19 sheets, mint-white ink, and #10B981 emerald accents.',
    colors: {
      bgColor: '#0c1210',
      surfaceColor: '#131c19',
      inkColor: '#e6f4ef',
      mutedInkColor: '#8aa39b',
      borderColor: '#22332d',
      accentColor: '#10b981',
      ballPrimaryColor: '#34d399',
      ballSecondaryColor: '#059669',
      ballAccentColor: '#fbbf24',
      tubColor: '#071410',
    },
  },
  'cyber-cobalt': {
    label: 'Cyber Cobalt',
    description: 'Clean #EBF1F8 paper, #FFFFFF sheets, deep #0F172A ink, and vivid #0055FF cobalt.',
    colors: {
      bgColor: '#ebf1f8',
      surfaceColor: '#ffffff',
      inkColor: '#0f172a',
      mutedInkColor: '#475569',
      borderColor: '#cbd5e1',
      accentColor: '#0055ff',
      ballPrimaryColor: '#0055ff',
      ballSecondaryColor: '#0ea5e9',
      ballAccentColor: '#f97316',
      tubColor: '#0b193d',
    },
  },
  'sunset-terracotta': {
    label: 'Sunset Terracotta',
    description: 'Warm #F6EDE7 sand canvas, #FFFDFB sheets, espresso #2C1810 ink, and #D95338 terracotta.',
    colors: {
      bgColor: '#f6ede7',
      surfaceColor: '#fffdfb',
      inkColor: '#2c1810',
      mutedInkColor: '#7a5c50',
      borderColor: '#e4d3c8',
      accentColor: '#d95338',
      ballPrimaryColor: '#d95338',
      ballSecondaryColor: '#e09f3e',
      ballAccentColor: '#9e2a2b',
      tubColor: '#3a1a12',
    },
  },
  'nordic-slate': {
    label: 'Nordic Slate',
    description: 'Cool #E4E8EC mist canvas, #F8FAFC sheets, #1E293B slate ink, and #0284C7 ice blue.',
    colors: {
      bgColor: '#e4e8ec',
      surfaceColor: '#f8fafc',
      inkColor: '#1e293b',
      mutedInkColor: '#64748b',
      borderColor: '#cbd5e1',
      accentColor: '#0284c7',
      ballPrimaryColor: '#0284c7',
      ballSecondaryColor: '#334155',
      ballAccentColor: '#0d9488',
      tubColor: '#0f172a',
    },
  },
  'obsidian-gold': {
    label: 'Obsidian & Gold',
    description: 'Velvet #111113 dark canvas, #1A1A1E cards, warm ivory #F5F2EB ink, and #EAB308 gold.',
    colors: {
      bgColor: '#111113',
      surfaceColor: '#1a1a1e',
      inkColor: '#f5f2eb',
      mutedInkColor: '#9c968b',
      borderColor: '#2c2c33',
      accentColor: '#eab308',
      ballPrimaryColor: '#eab308',
      ballSecondaryColor: '#f59e0b',
      ballAccentColor: '#ef4444',
      tubColor: '#09090b',
    },
  },
  'kinetic-electric': {
    label: 'Kinetic Electric',
    description: 'Pure #000000 pitch canvas, crisp #FFFFFF ink, and high-voltage #FF4D00 orange.',
    colors: {
      bgColor: '#000000',
      surfaceColor: '#0d0d0d',
      inkColor: '#ffffff',
      mutedInkColor: '#a3a3a3',
      borderColor: '#262626',
      accentColor: '#ff4d00',
      ballPrimaryColor: '#ff4d00',
      ballSecondaryColor: '#ffffff',
      ballAccentColor: '#ff8a00',
      tubColor: '#050505',
    },
  },
  'velvet-oxblood': {
    label: 'Velvet Oxblood',
    description: 'Deep #380B12 oxblood canvas, #F5EFEA warm alabaster ink, and #E2A9B1 soft rose.',
    colors: {
      bgColor: '#380b12',
      surfaceColor: '#48101a',
      inkColor: '#f5efea',
      mutedInkColor: '#d4b8bc',
      borderColor: '#5c1a24',
      accentColor: '#e2a9b1',
      ballPrimaryColor: '#d96b43',
      ballSecondaryColor: '#e2a9b1',
      ballAccentColor: '#f5efea',
      tubColor: '#24050a',
    },
  },
  'ink-and-coral': {
    label: 'Ink & Coral',
    description: 'Editorial #F8F7F4 off-white canvas, #111111 ink, #FF2A55 neon coral, and #FF7A00 tangerine.',
    colors: {
      bgColor: '#f8f7f4',
      surfaceColor: '#ffffff',
      inkColor: '#111111',
      mutedInkColor: '#52525b',
      borderColor: '#e4e2dd',
      accentColor: '#ff2a55',
      ballPrimaryColor: '#ff2a55',
      ballSecondaryColor: '#ff7a00',
      ballAccentColor: '#111111',
      tubColor: '#111111',
    },
  },
  'cobalt-grid': {
    label: 'Cobalt Grid',
    description: 'Deep #0A192F navy canvas, #F8FAFC crisp white ink, #1D4ED8 cobalt, and #00E5FF cyan.',
    colors: {
      bgColor: '#0a192f',
      surfaceColor: '#112240',
      inkColor: '#f8fafc',
      mutedInkColor: '#94a3b8',
      borderColor: '#233554',
      accentColor: '#00e5ff',
      ballPrimaryColor: '#1d4ed8',
      ballSecondaryColor: '#00e5ff',
      ballAccentColor: '#f8fafc',
      tubColor: '#061021',
    },
  },
  'acid-lime-brutalist': {
    label: 'Acid Lime Brutalist',
    description: 'Obsidian #09090B canvas, #FAFAFA chalk ink, and razor-sharp #C8FF00 acid lime.',
    colors: {
      bgColor: '#09090b',
      surfaceColor: '#141417',
      inkColor: '#fafafa',
      mutedInkColor: '#a1a1aa',
      borderColor: '#27272a',
      accentColor: '#c8ff00',
      ballPrimaryColor: '#c8ff00',
      ballSecondaryColor: '#fafafa',
      ballAccentColor: '#22c55e',
      tubColor: '#040406',
    },
  },
  'midnight-neon': {
    label: 'Midnight Neon',
    description: 'Deep slate #090D16 canvas, #F1F5F9 ink, #6366F1 indigo, and #22D3EE cyan.',
    colors: {
      bgColor: '#090d16',
      surfaceColor: '#111827',
      inkColor: '#f1f5f9',
      mutedInkColor: '#94a3b8',
      borderColor: '#1f2937',
      accentColor: '#22d3ee',
      ballPrimaryColor: '#6366f1',
      ballSecondaryColor: '#22d3ee',
      ballAccentColor: '#a855f7',
      tubColor: '#05080f',
    },
  },
  'terracotta-clay': {
    label: 'Terracotta Clay',
    description: 'Warm #FAF5F0 linen canvas, #2E3A2F olive pine ink, and #C85A32 terracotta.',
    colors: {
      bgColor: '#faf5f0',
      surfaceColor: '#ffffff',
      inkColor: '#2e3a2f',
      mutedInkColor: '#6b705c',
      borderColor: '#e6d8cc',
      accentColor: '#c85a32',
      ballPrimaryColor: '#c85a32',
      ballSecondaryColor: '#2e3a2f',
      ballAccentColor: '#e6c2a3',
      tubColor: '#2e3a2f',
    },
  },
  'nordic-mist': {
    label: 'Nordic Mist',
    description: 'Soft #F1F5F9 mist canvas, #FFFFFF sheets, #0F172A slate ink, and #0284C7 nordic blue.',
    colors: {
      bgColor: '#f1f5f9',
      surfaceColor: '#ffffff',
      inkColor: '#0f172a',
      mutedInkColor: '#475569',
      borderColor: '#cbd5e1',
      accentColor: '#0284c7',
      ballPrimaryColor: '#0284c7',
      ballSecondaryColor: '#0f172a',
      ballAccentColor: '#38bdf8',
      tubColor: '#0f172a',
    },
  },
  'botanical-sage': {
    label: 'Botanical Sage',
    description: 'Soft #F4F7F2 mist canvas, #1E2D24 forest ink, #4D7C5B sage green, and #A3B18A fern.',
    colors: {
      bgColor: '#f4f7f2',
      surfaceColor: '#ffffff',
      inkColor: '#1e2d24',
      mutedInkColor: '#52665a',
      borderColor: '#d5dfd2',
      accentColor: '#4d7c5b',
      ballPrimaryColor: '#4d7c5b',
      ballSecondaryColor: '#a3b18a',
      ballAccentColor: '#1e2d24',
      tubColor: '#1e2d24',
    },
  },
  'vault-navy-gold': {
    label: 'Vault Navy & Gold',
    description: 'Authoritative #0B1D3A vault navy, #F8FAFC ivory ink, and #C5A059 brushed gold.',
    colors: {
      bgColor: '#0b1d3a',
      surfaceColor: '#132a4f',
      inkColor: '#f8fafc',
      mutedInkColor: '#9fb3c8',
      borderColor: '#1e3a5f',
      accentColor: '#c5a059',
      ballPrimaryColor: '#c5a059',
      ballSecondaryColor: '#1e3a5f',
      ballAccentColor: '#f8fafc',
      tubColor: '#071226',
    },
  },
};

export const DEFAULT_SITE_CUSTOMIZATION: SiteCustomizationConfig = {
  themePreset: 'studio-gallery',
  colors: { ...THEME_PRESETS['studio-gallery'].colors, loaderBgColor: '' },
  typography: {
    displayFont: 'sf-pro',
    monoFont: 'sf-pro',
    bossFont: 'sf-pro',
    tubLogoFont: 'sf-rounded',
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
    achievements: DEFAULT_ACHIEVEMENTS,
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
    slideOrder: [...DEFAULT_SLIDE_ORDER],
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
    loaderNumberPosition: 'bottom-right',
    loaderNumberPlacement: 'bottom-right',
    loaderNumberFont: 'helvetica',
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
    loaderCaptionSizePx: 16,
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
    dialRadiusAcademics: 220,
    dialCardForwardZ: 155,
    heroTextAlign: 'left',
    scrollAnimationMode: 'normal',
    v3SkinOverlay: { hat: true, jacket: true, sleeves: true, pants: true },
    v3SlideOrder: [...DEFAULT_SLIDE_ORDER],
    v3SlideMeta: {},
    v3IslandSlideMap: {
      profile: 'bio',
      projects: 'projects',
      certifications: 'credentials',
      education: 'academics',
      skills: 'skills',
      resume: 'resume',
    },
  },
  assets: {
    portraitUrl: '',
    portraitOffsetX: 0,
    portraitOffsetY: 0,
    portraitScale: 1,
    portraitLinkUrl: '',
    bannerUrl: '',
    backgroundWallpaperUrl: '',
    resumePdfUrl: '',
    tubLogoUrl: '',
    v3SkinUrl: '',
    v3Backgrounds: {
      spring: '/textures/v3_4/backgrounds/spring.jpg',
      rainy: '/textures/v3_4/backgrounds/rainy.jpg',
      fall: '/textures/v3_4/backgrounds/fall.jpg',
      snow: '/textures/v3_4/backgrounds/snow.jpg',
      summer: '/textures/v3_4/backgrounds/summer.jpg',
      night: '/textures/v3_4/backgrounds/night.jpg',
    },
    skillLogos: [...DEFAULT_HANDDRAWN_BALL_LOGOS],
    bakedSkillLogos: {},
    heroNameDrawings: [...DEFAULT_HERO_NAME_DRAWINGS],
    customBallSprites: [...DEFAULT_HANDDRAWN_BALL_SPRITES],
    experienceImageUrl: '',
    srmLogoUrl: '',
    interLogoUrl: '',
    schoolLogoUrl: '',
    semesterLogoUrls: {},
    imageAdjustments: {},
  },
};

export interface CustomizerCatalogEntry {
  id: string;
  category: 'theme' | 'colors' | 'turntable' | 'typography' | 'copy' | 'links' | 'skills' | 'layout' | 'media';
  label: string;
  description: string;
  path: string;
  control: 'preset' | 'color' | 'select' | 'range' | 'text' | 'textarea' | 'toggle' | 'asset' | 'slideOrder' | 'randomizer' | 'skillLogos';
  keywords: string[];
  previewKind:
    | 'preset'
    | 'color-bg'
    | 'color-surface'
    | 'color-ink'
    | 'color-accent'
    | 'color-orange'
    | 'color-blue'
    | 'color-red'
    | 'turntable-arc'
    | 'turntable-size'
    | 'turntable-order'
    | 'spheres'
    | 'spheres-mode'
    | 'tub-3d'
    | 'font-display'
    | 'font-mono'
    | 'font-scale'
    | 'minimap'
    | 'crosshair'
    | 'circle'
    | 'text'
    | 'asset';
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  assetKind?: 'portrait' | 'banner' | 'resumePdf' | 'tubLogo' | 'backgroundWallpaper';
  accept?: string;
}

export const CUSTOMIZER_CATALOG: CustomizerCatalogEntry[] = [
  {
    id: 'themePreset',
    category: 'theme',
    label: 'Gallery Theme Preset',
    description: 'One-click palette presets across the gallery backdrop, specimen sheets, and signal accents.',
    path: 'themePreset',
    control: 'preset',
    previewKind: 'preset',
    keywords: ['theme', 'palette', 'dark mode', 'light mode', 'color scheme', 'preset', 'skin', 'style', 'look'],
  },
  {
    id: 'bgColor',
    category: 'colors',
    label: 'Gallery Backdrop Color',
    description: 'Outer canvas color surrounding the turntable specimen sheets.',
    path: 'colors.bgColor',
    control: 'color',
    previewKind: 'color-bg',
    keywords: ['background', 'backdrop', 'canvas', 'page color', 'gray', 'wallpaper', 'outer bg'],
  },
  {
    id: 'surfaceColor',
    category: 'colors',
    label: 'Specimen Sheet Surface',
    description: 'Card and slide background color.',
    path: 'colors.surfaceColor',
    control: 'color',
    previewKind: 'color-surface',
    keywords: ['card color', 'slide background', 'sheet', 'white', 'surface', 'panel'],
  },
  {
    id: 'inkColor',
    category: 'colors',
    label: 'Primary Ink Color',
    description: 'Main text, headings, and icon color.',
    path: 'colors.inkColor',
    control: 'color',
    previewKind: 'color-ink',
    keywords: ['text color', 'font color', 'ink', 'heading color', 'black', 'foreground'],
  },
  {
    id: 'mutedInkColor',
    category: 'colors',
    label: 'Sheet Label & Muted Ink',
    description: 'Floating sheet labels, metadata, and secondary captions.',
    path: 'colors.mutedInkColor',
    control: 'color',
    previewKind: 'color-ink',
    keywords: ['muted', 'subtitle', 'label color', 'gray text', 'caption', 'secondary text'],
  },
  {
    id: 'borderColor',
    category: 'colors',
    label: 'Hairline Rule & Border',
    description: 'Subtle 1px dividers and subpage card borders.',
    path: 'colors.borderColor',
    control: 'color',
    previewKind: 'color-surface',
    keywords: ['border', 'outline', 'divider', 'line', 'stroke', 'hairline'],
  },
  {
    id: 'accentColor',
    category: 'colors',
    label: 'Primary Signal Accent (Bio & Manifesto)',
    description: 'Color for the Bio circle, Manifesto sheet background, and text selection highlight.',
    path: 'colors.accentColor',
    control: 'color',
    previewKind: 'color-accent',
    keywords: ['yellow', 'accent', 'highlight', 'manifesto', 'selection', 'bio circle', 'brand color'],
  },
  {
    id: 'ballPrimaryColor',
    category: 'colors',
    label: 'Experience Sheet Circle Accent',
    description: 'Signal circle color inside the Work Experience / Lab slide.',
    path: 'colors.ballPrimaryColor',
    control: 'color',
    previewKind: 'color-orange',
    keywords: ['orange', 'lab', 'experience', 'circle', 'internship color'],
  },
  {
    id: 'ballSecondaryColor',
    category: 'colors',
    label: 'Academics Glyph Accent',
    description: 'Color of the pixel cursor emblem inside the Academics slide.',
    path: 'colors.ballSecondaryColor',
    control: 'color',
    previewKind: 'color-blue',
    keywords: ['blue', 'academics', 'pixel', 'cursor', 'icon color', 'education'],
  },
  {
    id: 'ballAccentColor',
    category: 'colors',
    label: 'Resume Slide Accent',
    description: 'Oversized typography color inside the Resume slide.',
    path: 'colors.ballAccentColor',
    control: 'color',
    previewKind: 'color-red',
    keywords: ['red', 'resume', 'cv', 'accent'],
  },
  {
    id: 'tubColor',
    category: 'colors',
    label: '3D Intro Tub Solid Color',
    description: 'Opaque solid surface color of the N-sided 3D KG. vessel in the landing darkroom.',
    path: 'colors.tubColor',
    control: 'color',
    previewKind: 'tub-3d',
    keywords: ['tub color', 'vessel', '3d tub', 'kg', 'gk', 'navy', 'solid tub', 'intro color'],
  },
  {
    id: 'slideOrder',
    category: 'turntable',
    label: 'Turntable Slide Rearrangement',
    description: 'Drag or step slides to reorder the sequence around the upper semi-circle turntable.',
    path: 'layout.slideOrder',
    control: 'slideOrder',
    previewKind: 'turntable-order',
    keywords: ['reorder', 'rearrange', 'order', 'sequence', 'move slides', 'cards', 'sort', 'layout'],
  },
  {
    id: 'magneticSnap',
    category: 'turntable',
    label: 'Magnetic Detent Snap',
    description: 'Snaps the nearest slide cleanly to center and magnifies it when scrolling pauses.',
    path: 'layout.magneticSnap',
    control: 'toggle',
    previewKind: 'turntable-arc',
    keywords: ['magnet', 'magnetic', 'snap', 'resistance', 'detent', 'lock', 'center'],
  },
  {
    id: 'turnZoomRatio',
    category: 'turntable',
    label: 'Turn Zoom-Out Ratio',
    description: 'How small slides shrink while rotating before popping up in the center.',
    path: 'layout.turnZoomRatio',
    control: 'range',
    previewKind: 'turntable-arc',
    min: 0.65,
    max: 0.96,
    step: 0.02,
    unit: '×',
    keywords: ['zoom', 'shrink', 'pop', 'magnify', 'scale', 'minimize', 'pulse', 'size'],
  },
  {
    id: 'turntableRadius',
    category: 'turntable',
    label: 'Turntable Arc Radius',
    description: 'Curvature radius of the upper semi-circle wheel.',
    path: 'layout.turntableRadius',
    control: 'range',
    previewKind: 'turntable-arc',
    min: 1600,
    max: 3600,
    step: 100,
    unit: 'px',
    keywords: ['radius', 'curve', 'semi circle', 'arc', 'wheel', 'turntable', 'curvature'],
  },
  {
    id: 'turntableAngleDeg',
    category: 'turntable',
    label: 'Slide Tilt Angle Step',
    description: 'Angular spacing in degrees between adjacent slides on the turntable.',
    path: 'layout.turntableAngleDeg',
    control: 'range',
    previewKind: 'turntable-arc',
    min: 18,
    max: 48,
    step: 1,
    unit: '°',
    keywords: ['angle', 'tilt', 'rotation', 'degrees', 'spacing', 'gap', 'arc'],
  },
  {
    id: 'turntableStiffness',
    category: 'turntable',
    label: 'Rotation Speed & Spring Stiffness',
    description: 'Higher stiffness spins and snaps faster; lower feels heavier and more viscous.',
    path: 'layout.turntableStiffness',
    control: 'range',
    previewKind: 'turntable-arc',
    min: 120,
    max: 500,
    step: 10,
    keywords: ['speed', 'velocity', 'viscosity', 'inertia', 'spring', 'stiffness', 'smoothness', 'fast', 'slow'],
  },
  {
    id: 'cardWidth',
    category: 'turntable',
    label: 'Slide Card Width',
    description: 'Base width of each rectangular specimen sheet.',
    path: 'layout.cardWidth',
    control: 'range',
    previewKind: 'turntable-size',
    min: 960,
    max: 1360,
    step: 20,
    unit: 'px',
    keywords: ['width', 'card size', 'dimensions', 'rectangle', 'sheet size'],
  },
  {
    id: 'cardHeight',
    category: 'turntable',
    label: 'Slide Card Height',
    description: 'Base height of each rectangular specimen sheet.',
    path: 'layout.cardHeight',
    control: 'range',
    previewKind: 'turntable-size',
    min: 560,
    max: 820,
    step: 20,
    unit: 'px',
    keywords: ['height', 'card size', 'dimensions', 'tall', 'aspect ratio'],
  },
  {
    id: 'physicsCursorForce',
    category: 'turntable',
    label: 'Inner-Slide Typography Parallax',
    description: 'Multiplier for horizontal 620px title glide inside clipped slides.',
    path: 'layout.physicsCursorForce',
    control: 'range',
    previewKind: 'turntable-arc',
    min: 0.2,
    max: 2.0,
    step: 0.1,
    unit: '×',
    keywords: ['parallax', 'inner slide', 'text move', 'typography speed', 'glide'],
  },
  {
    id: 'displayFont',
    category: 'typography',
    label: 'Primary Display & Body Font',
    description: 'Applies across headings, slide typography, and default page copy.',
    path: 'typography.displayFont',
    control: 'select',
    previewKind: 'font-display',
    options: [
      { value: 'sf-pro', label: 'San Francisco / Helvetica Neue (Unified)' },
      { value: 'plus-jakarta', label: 'Plus Jakarta Sans (Modern Neo-Grotesque)' },
      { value: 'inter', label: 'Inter (Clean Swiss UI)' },
      { value: 'instrument-serif', label: 'Instrument Serif (Editorial Condensed)' },
      { value: 'cormorant-garamond', label: 'Cormorant Garamond (Classic Literary Serif)' },
      { value: 'archivo-black', label: 'Archivo Black (Heavy Brutalist Display)' },
      { value: 'space-mono', label: 'Space Mono (Geometric Brutalist)' },
      { value: 'jetbrains-mono', label: 'JetBrains Mono (Technical Grid)' },
    ],
    keywords: ['font', 'typeface', 'sans', 'serif', 'typography', 'headings', 'body font'],
  },
  {
    id: 'monoFont',
    category: 'typography',
    label: 'Label & Index Font',
    description: 'Font face used for labels, metadata, and counters.',
    path: 'typography.monoFont',
    control: 'select',
    previewKind: 'font-mono',
    options: [
      { value: 'sf-pro', label: 'San Francisco / Helvetica Neue (Unified)' },
      { value: 'jetbrains-mono', label: 'JetBrains Mono' },
      { value: 'space-mono', label: 'Space Mono (Retro Geometric)' },
      { value: 'ibm-plex-mono', label: 'IBM Plex Mono (Precision Engineering)' },
    ],
    keywords: ['mono', 'monospace', 'code font', 'jetbrains', 'labels'],
  },
  {
    id: 'bossFont',
    category: 'typography',
    label: 'Boss Fight HUD Font',
    description: 'Font used inside the Oni Boss Fight HUD and outcome overlays.',
    path: 'typography.bossFont',
    control: 'select',
    previewKind: 'font-mono',
    options: [
      { value: 'site-display', label: 'Match Website Display Font' },
      { value: 'instrument-serif', label: 'Instrument Serif (Editorial)' },
      { value: 'space-mono', label: 'Space Mono (16-Bit Arcade)' },
      { value: 'site-mono', label: 'Match Label Mono Font' },
    ],
    keywords: ['boss fight font', 'oni font', 'hud font', 'gameboy', 'retro font', 'custom font'],
  },
  {
    id: 'heroScaleRem',
    category: 'typography',
    label: 'Bio Line Font Size',
    description: 'Scale of stacked clip-reveal bio lines inside Sheet 0.',
    path: 'typography.heroScaleRem',
    control: 'range',
    previewKind: 'font-scale',
    min: 3.5,
    max: 6.8,
    step: 0.1,
    unit: 'rem',
    keywords: ['bio size', 'font size', 'text size', 'h1', 'hero text'],
  },
  {
    id: 'gridGutterPx',
    category: 'typography',
    label: 'Subpage Container Gutter',
    description: 'Horizontal padding on /projects, /academics, /credentials, and /skills.',
    path: 'typography.gridGutterPx',
    control: 'range',
    previewKind: 'turntable-size',
    min: 16,
    max: 64,
    step: 4,
    unit: 'px',
    keywords: ['padding', 'margin', 'gutter', 'spacing', 'subpage'],
  },
  {
    id: 'slideFocusZoomPct',
    category: 'layout',
    label: 'Slide Focus Zoom Scale (%)',
    description: 'Adjust how large each slide zooms when centered (74% = framed gallery card, 100% = full-screen fill on every slide).',
    path: 'layout.slideFocusZoomPct',
    control: 'range',
    previewKind: 'turntable-size',
    min: 55,
    max: 100,
    step: 1,
    unit: '%',
    keywords: ['fullscreen', 'full screen', 'fill screen', 'zoom slider', 'every slide', 'whole page', 'expand', 'scale'],
  },
  {
    id: 'enableBackgroundSpheres',
    category: 'layout',
    label: 'Background Interactive Spheres',
    description: 'Toggle real-time colliding physics spheres around the page margins.',
    path: 'layout.enableBackgroundSpheres',
    control: 'toggle',
    previewKind: 'spheres',
    keywords: ['spheres', 'balls', 'blobs', 'background', 'physics', 'toggle', 'on', 'off', 'particles'],
  },
  {
    id: 'enableBallLogos',
    category: 'layout',
    label: 'Skill Logos Inside Balls (Upload & Toggle)',
    description: 'Toggle and upload skill PNG logos (C, C++, Java, Python, React) randomly attached inside the balls.',
    path: 'layout.enableBallLogos',
    control: 'toggle',
    previewKind: 'spheres',
    keywords: ['ball logos', 'skill logos', 'png logos', 'c', 'c++', 'java', 'badges', 'icons on balls', 'upload skills'],
  },
  {
    id: 'spheresPhysicsMode',
    category: 'layout',
    label: 'Sphere Physics Behavior Mode',
    description: 'Choose how background spheres behave: Heavenly Bodies (repelling magnets), Simple Ball Pit, or Bouncy Pogo-Stick.',
    path: 'layout.spheresPhysicsMode',
    control: 'select',
    previewKind: 'spheres-mode',
    options: [
      { value: 'magnet', label: 'Heavenly Bodies (Repelling Magnets)' },
      { value: 'ballpit', label: 'Simple Ball Pit (Gravity & Rolling)' },
      { value: 'pogo', label: 'Bouncy Pogo-Stick (Vertical Spring Hops)' },
    ],
    keywords: [
      'physics mode',
      'heavenly bodies',
      'repelling magnets',
      'magnet',
      'ball pit',
      'ballpit',
      'simple balls',
      'pogo',
      'pogo stick',
      'bouncy',
      'bounce',
      'gravity',
      'spheres behavior',
    ],
  },
  {
    id: 'spheresRenderStyle',
    category: 'layout',
    label: 'Ball Shading Style (3D vs 2D)',
    description: 'Render intro & background spheres as shaded 3D volumetric marbles or clean flat 2D circles.',
    path: 'layout.spheresRenderStyle',
    control: 'select',
    previewKind: 'spheres',
    options: [
      { value: '3d', label: '3D Volumetric Shaded Spheres' },
      { value: '2d', label: '2D Minimal Flat Circles' },
    ],
    keywords: ['3d', '2d', 'flat', 'shaded', 'render', 'spheres look', 'ball style', 'marbles', 'circles'],
  },
  {
    id: 'v2LoaderMode',
    category: 'layout',
    label: 'V2 Loading Screen Animation',
    description: 'Choose V2 preloader physics: interactive liquid water tank fill, 3D spheres, or 2D flat physics circles.',
    path: 'layout.v2LoaderMode',
    control: 'select',
    previewKind: 'spheres',
    options: [
      { value: 'liquid', label: 'Fluid Water Tank Fill (Physics)' },
      { value: 'balls-3d', label: '3D Volumetric Physics Balls' },
      { value: 'balls-2d', label: '2D Minimal Flat Physics Circles' },
    ],
    keywords: ['loader', 'loading', 'water', 'liquid', 'fluid', 'bottle', 'tank', 'balls', '2d', '3d', 'preloader'],
  },
  {
    id: 'loaderNumberPosition',
    category: 'layout',
    label: 'Loading Number Corner (Default Bottom-Right)',
    description: 'Move the loading progress numeral to Bottom Right, Bottom Left, Top Right, Top Left, Bottom Center, or Center.',
    path: 'layout.loaderNumberPlacement',
    control: 'select',
    previewKind: 'spheres',
    options: [
      { value: 'bottom-right', label: 'Bottom Right (Flush Corner)' },
      { value: 'bottom-left', label: 'Bottom Left' },
      { value: 'bottom-center', label: 'Bottom Center' },
      { value: 'top-right', label: 'Top Right' },
      { value: 'top-left', label: 'Top Left' },
      { value: 'center', label: 'Center' },
    ],
    keywords: ['loader', 'loading', 'number', 'position', 'corner', 'bottom right', 'v1', 'v2', 'v3', 'alignment'],
  },
  {
    id: 'loaderShowLogoAnimation',
    category: 'layout',
    label: 'Loading Foreground GK Doodle Animation',
    description: 'Play your animated hand-drawn GK stick-figure logo in the foreground above the blurred liquid water.',
    path: 'layout.loaderShowLogoAnimation',
    control: 'toggle',
    previewKind: 'tub-3d',
    keywords: ['loader', 'logo animation', 'doodle', 'stick figure', 'gk', 'loading screen'],
  },
  {
    id: 'loaderWaterBlurPx',
    category: 'layout',
    label: 'Loading Water Background Blur',
    description: 'Soft Gaussian blur applied behind the foreground logo animation during loading.',
    path: 'layout.loaderWaterBlurPx',
    control: 'range',
    previewKind: 'spheres',
    min: 0,
    max: 18,
    step: 0.5,
    unit: 'px',
    keywords: ['blur', 'water', 'liquid', 'loader', 'background'],
  },
  {
    id: 'loaderNumberSizePx',
    category: 'layout',
    label: 'Loading Number Size (px)',
    description: 'Size of the loading progress numeral (default 216px flush in bottom-right corner, proportional on mobile).',
    path: 'layout.loaderNumberSizePx',
    control: 'range',
    previewKind: 'font-scale',
    min: 48,
    max: 340,
    step: 4,
    unit: 'px',
    keywords: ['90', '216', 'size', 'number', 'loader', 'progress'],
  },
  {
    id: 'loaderBgColor',
    category: 'colors',
    label: 'Loading Background Color (Blank = Theme BG)',
    description: 'Optional custom background color behind the rising liquid wave or falling ballpit on the loading screen.',
    path: 'colors.loaderBgColor',
    control: 'color',
    previewKind: 'color-bg',
    keywords: ['loader', 'background', 'color', 'loading screen', 'canvas bg'],
  },
  {
    id: 'loaderNumberRotation',
    category: 'layout',
    label: 'Loading Number Rotation (deg)',
    description: 'Rotate the corner loading numeral (e.g. 0°, 90°, -90°).',
    path: 'layout.loaderNumberRotation',
    control: 'range',
    previewKind: 'font-scale',
    min: -90,
    max: 90,
    step: 5,
    unit: '°',
    keywords: ['90', 'rotate', 'rotation', 'angle', 'loader', 'number'],
  },
  {
    id: 'loaderNumberColor',
    category: 'colors',
    label: 'Loading Number Custom Color (Blank = Auto)',
    description: 'Optional color override for the loading numeral in the corner.',
    path: 'layout.loaderNumberColor',
    control: 'color',
    previewKind: 'color-ink',
    keywords: ['loader', 'number', 'color', 'tint'],
  },
  {
    id: 'loaderLogoScale',
    category: 'layout',
    label: 'Loader Animation Scale',
    description: 'Scale the foreground GK stick-figure animation on the loading screen.',
    path: 'layout.loaderLogoScale',
    control: 'range',
    previewKind: 'tub-3d',
    min: 0.35,
    max: 2.4,
    step: 0.05,
    unit: 'x',
    keywords: ['loader', 'logo', 'scale', 'size', 'animation'],
  },
  {
    id: 'loaderLogoRotation',
    category: 'layout',
    label: 'Loader Animation Rotation',
    description: 'Rotate the foreground GK animation on the loading screen.',
    path: 'layout.loaderLogoRotation',
    control: 'range',
    previewKind: 'tub-3d',
    min: -180,
    max: 180,
    step: 2,
    unit: '°',
    keywords: ['loader', 'logo', 'rotation', 'angle', 'animation'],
  },
  {
    id: 'loaderLogoColor',
    category: 'colors',
    label: 'Loader Animation Color Tint (Blank = Auto)',
    description: 'Optional custom color tint for the foreground GK loading animation.',
    path: 'layout.loaderLogoColor',
    control: 'color',
    previewKind: 'color-ink',
    keywords: ['loader', 'logo', 'color', 'tint', 'animation'],
  },
  {
    id: 'loaderLogoUrl',
    category: 'layout',
    label: 'Logo / Loading Animation Asset',
    description: 'Select a preset or uploaded APNG / animated PNG / GIF / WebP for the floating GK logo and loading centerpiece.',
    path: 'layout.loaderLogoUrl',
    control: 'text',
    previewKind: 'tub-3d',
    keywords: ['loader', 'logo animation', 'animation', 'apng', 'upload', 'gif', 'smooth 2.0'],
  },
  {
    id: 'loaderCaptionText',
    category: 'copy',
    label: 'Loading Screen Dialogue ("all elements are hand-drawn")',
    description: 'Editable small caption displayed on the initial loading screen (clear to hide).',
    path: 'layout.loaderCaptionText',
    control: 'text',
    previewKind: 'text',
    keywords: ['all elements are hand-drawn', 'loader caption', 'dialogue', 'loading text', 'subtitle'],
  },
  {
    id: 'loaderCaptionPlacement',
    category: 'layout',
    label: 'Loading Dialogue Position',
    description: 'Where the loading dialogue appears on screen (default Bottom Center).',
    path: 'layout.loaderCaptionPlacement',
    control: 'select',
    previewKind: 'spheres',
    options: [
      { value: 'bottom-center', label: 'Lower Middle (Bottom Center)' },
      { value: 'bottom-left', label: 'Bottom Left' },
      { value: 'bottom-right', label: 'Bottom Right' },
      { value: 'top-left', label: 'Top Left' },
      { value: 'top-right', label: 'Top Right' },
      { value: 'center', label: 'Center' },
    ],
    keywords: ['loader caption', 'position', 'placement', 'dialogue', 'loading text'],
  },
  {
    id: 'loaderCaptionFont',
    category: 'typography',
    label: 'Loading Dialogue Font',
    description: 'Typography family used by the loading screen dialogue.',
    path: 'layout.loaderCaptionFont',
    control: 'select',
    previewKind: 'font-scale',
    options: [
      { value: 'helvetica', label: 'San Francisco / Helvetica' },
      { value: 'plus-jakarta', label: 'San Francisco / UI Clean' },
      { value: 'space-mono', label: 'SF / Monospace Style' },
    ],
    keywords: ['loader caption', 'font', 'dialogue', 'typography'],
  },
  {
    id: 'loaderCaptionSizePx',
    category: 'layout',
    label: 'Loading Dialogue Size (px)',
    description: 'Font size of the loading screen dialogue.',
    path: 'layout.loaderCaptionSizePx',
    control: 'range',
    previewKind: 'font-scale',
    min: 9,
    max: 36,
    step: 1,
    unit: 'px',
    keywords: ['loader caption', 'size', 'font size', 'dialogue'],
  },
  {
    id: 'loaderCaptionRotation',
    category: 'layout',
    label: 'Loading Dialogue Rotation (deg)',
    description: 'Tilt angle of the loading screen dialogue.',
    path: 'layout.loaderCaptionRotation',
    control: 'range',
    previewKind: 'font-scale',
    min: -45,
    max: 45,
    step: 1,
    unit: '°',
    keywords: ['loader caption', 'rotation', 'angle', 'dialogue'],
  },
  {
    id: 'loaderCaptionColor',
    category: 'colors',
    label: 'Loading Dialogue Color (Blank = Auto)',
    description: 'Optional color override for the loading screen dialogue.',
    path: 'layout.loaderCaptionColor',
    control: 'color',
    previewKind: 'color-ink',
    keywords: ['loader caption', 'color', 'dialogue', 'tint'],
  },
  {
    id: 'useHanddrawnTheme',
    category: 'theme',
    label: 'Hand-Drawn Doodles Artwork Mode',
    description: 'Use your hand-drawn watercolor slides, handwritten badges, contact icons, and sound button doodles across V2.',
    path: 'layout.useHanddrawnTheme',
    control: 'toggle',
    previewKind: 'preset',
    keywords: ['doodle', 'handdrawn', 'hand drawn', 'sketch', 'watercolor', 'art'],
  },
  {
    id: 'soundButtonStyle',
    category: 'layout',
    label: 'Sound Button Doodle Style',
    description: 'Pick your circled megaphone doodle, bare speaker doodle, or minimal vector icon.',
    path: 'layout.soundButtonStyle',
    control: 'select',
    previewKind: 'circle',
    options: [
      { value: 'circled', label: 'Hand-Drawn Circled Megaphone' },
      { value: 'icon', label: 'Hand-Drawn Bare Megaphone' },
      { value: 'minimal', label: 'Minimal Vector Speaker' },
    ],
    keywords: ['sound', 'mute', 'speaker', 'doodle', 'button'],
  },
  {
    id: 'soundButtonScale',
    category: 'layout',
    label: 'Sound Button Size Scale',
    description: 'Scale the floating bottom-right sound button doodle.',
    path: 'layout.soundButtonScale',
    control: 'range',
    previewKind: 'circle',
    min: 0.5,
    max: 2.0,
    step: 0.05,
    unit: 'x',
    keywords: ['sound', 'scale', 'size', 'doodle'],
  },
  {
    id: 'soundButtonRotation',
    category: 'layout',
    label: 'Sound Button Rotation',
    description: 'Rotate the floating bottom-right sound button doodle.',
    path: 'layout.soundButtonRotation',
    control: 'range',
    previewKind: 'circle',
    min: -45,
    max: 45,
    step: 1,
    unit: '°',
    keywords: ['sound', 'rotation', 'tilt', 'doodle'],
  },
  {
    id: 'loaderNumberFont',
    category: 'typography',
    label: 'Loading Number Font (V1 / V2 / V3)',
    description: 'Choose the display font for the loading numeral across V1, V2, and V3 (Helvetica Neue, Futuristic Mono, Display Black, Serif).',
    path: 'layout.loaderNumberFont',
    control: 'select',
    previewKind: 'font-display',
    options: [
      { value: 'helvetica', label: 'Helvetica Neue (Default Clean)' },
      { value: 'space-mono', label: 'Space Mono (Futuristic Technical)' },
      { value: 'jetbrains-mono', label: 'JetBrains Mono (Cyber HUD)' },
      { value: 'archivo-black', label: 'Archivo Black (Brutalist Heavy)' },
      { value: 'instrument-serif', label: 'Instrument Serif (Editorial)' },
      { value: 'plus-jakarta', label: 'Plus Jakarta Sans (Modern Geometric)' },
    ],
    keywords: ['loader', 'loading', 'font', 'helvetica', 'futuristic', 'mono', 'typography', 'number', 'v1', 'v2', 'v3'],
  },
  {
    id: 'enableSandClockProgress',
    category: 'layout',
    label: 'Sand-Clock Completion Gravity',
    description: 'Drop background balls down as you scroll toward the end of the portfolio and lift them back up on scroll-back.',
    path: 'layout.enableSandClockProgress',
    control: 'toggle',
    previewKind: 'spheres',
    keywords: ['sand clock', 'hourglass', 'completion', 'progress balls', 'gravity drop', 'scroll indicator', 'sink', 'rise'],
  },
  {
    id: 'tubSides',
    category: 'layout',
    label: '3D Intro Tub Polygonal Sides (N)',
    description: 'Number of vertical sides on the 3D GK tub on the darkroom intro screen.',
    path: 'layout.tubSides',
    control: 'range',
    previewKind: 'tub-3d',
    min: 4,
    max: 16,
    step: 1,
    unit: ' sides',
    keywords: ['tub', '3d tub', 'n sides', 'polygon', 'gk', 'intro model', 'container', 'sides'],
  },
  {
    id: 'tubLogoText',
    category: 'copy',
    label: '3D Intro Tub Text Emblem',
    description: 'Editable emblem stamped onto the 3D intro tub when no custom PNG logo is uploaded (default: GK.).',
    path: 'copy.tubLogoText',
    control: 'text',
    previewKind: 'tub-3d',
    keywords: ['tub text', 'gk', 'gk.', 'logo text', 'intro text', 'emblem'],
  },
  {
    id: 'tubLogoFont',
    category: 'typography',
    label: '3D Intro Tub Emblem Font',
    description: 'Font family used for the tub text emblem with live polygon preview.',
    path: 'typography.tubLogoFont',
    control: 'select',
    previewKind: 'tub-3d',
    options: [
      { value: 'sf-rounded', label: 'Rounded Sans / SF Rounded (Default)' },
      { value: 'plus-jakarta', label: 'Plus Jakarta Sans' },
      { value: 'instrument-serif', label: 'Instrument Serif' },
      { value: 'space-mono', label: 'Space Mono' },
      { value: 'jetbrains-mono', label: 'JetBrains Mono' },
    ],
    keywords: ['tub font', 'gk font', 'rounded font', 'helvetica', 'san francisco', 'logo font'],
  },
  {
    id: 'enableViscousCursor',
    category: 'layout',
    label: 'Viscous Liquid Sphere Cursor',
    description: 'Inertial liquid droplet cursor with a theme-reactive orbit ring.',
    path: 'layout.enableViscousCursor',
    control: 'toggle',
    previewKind: 'circle',
    keywords: ['cursor', 'mouse', 'pointer', 'liquid', 'orbit', 'ring', 'viscous', 'inertia'],
  },
  {
    id: 'enableLandingIntro',
    category: 'layout',
    label: 'Landing Intro: 3D Balls Bucket Overlay (Off = Direct to Slide 1)',
    description: 'Start inside the darkroom 3D GK. balls bucket before bursting into Slide 1. Turn off to go straight from loading water/balls into Slide 1.',
    path: 'layout.enableLandingIntro',
    control: 'toggle',
    previewKind: 'turntable-arc',
    keywords: ['intro', 'spotlight', 'dark room', 'polygon', 'tub', 'bucket', 'balls bucket', 'gk', 'landing', 'direct', 'skip'],
  },
  {
    id: 'spheresSeed',
    category: 'layout',
    label: 'Randomize Background Spheres',
    description: 'Generate a fresh random distribution of sphere sizes, positions, and colors.',
    path: 'layout.spheresSeed',
    control: 'randomizer',
    previewKind: 'spheres',
    keywords: ['randomize', 'randomiser', 'shuffle', 'seed', 'spheres', 'balls', 'blobs', 'regenerate'],
  },
  {
    id: 'spheresCount',
    category: 'layout',
    label: 'Background Sphere Density',
    description: 'Controls base count in the intro tub and background fill density.',
    path: 'layout.spheresCount',
    control: 'range',
    previewKind: 'spheres',
    min: 6,
    max: 32,
    step: 1,
    keywords: ['sphere count', 'ball count', 'blobs', 'density', 'amount'],
  },
  {
    id: 'spheresOpacity',
    category: 'layout',
    label: 'Background Sphere Opacity',
    description: 'Visual opacity of the background physics spheres.',
    path: 'layout.spheresOpacity',
    control: 'range',
    previewKind: 'spheres',
    min: 0.15,
    max: 1.0,
    step: 0.05,
    keywords: ['opacity', 'transparency', 'fade', 'spheres', 'blobs'],
  },
  {
    id: 'showAvailabilityBadge',
    category: 'layout',
    label: 'Show Top Progress Minimap',
    description: 'Display the centered vertical tick progress indicator at top of screen.',
    path: 'layout.showAvailabilityBadge',
    control: 'toggle',
    previewKind: 'minimap',
    keywords: ['minimap', 'progress bar', 'ticks', 'top bar', 'indicator'],
  },
  {
    id: 'physicsBallCount',
    category: 'layout',
    label: 'Minimap Tick Count',
    description: 'Number of vertical 1px tick marks in the top progress indicator.',
    path: 'layout.physicsBallCount',
    control: 'range',
    previewKind: 'minimap',
    min: 8,
    max: 30,
    step: 1,
    keywords: ['ticks', 'minimap count', 'progress marks', 'lines'],
  },
  {
    id: 'adaptiveImageRatio',
    category: 'layout',
    label: 'Adaptive Image Aspect Ratio',
    description: 'Adapt card and modal image frames to each uploaded image aspect ratio so logos and screenshots are never cropped.',
    path: 'layout.adaptiveImageRatio',
    control: 'toggle',
    keywords: ['image', 'aspect', 'ratio', 'adaptive', 'crop', 'cutoff', 'fit', 'contain'],
    previewKind: 'minimap',
  },
  {
    id: 'enableTubGyro',
    category: 'layout',
    label: 'Intro Tub Gyroscope (Mobile)',
    description: 'Use device tilt/gyroscope for the landing page 3D tub of balls only (disabled on main site for 60fps).',
    path: 'layout.enableTubGyro',
    control: 'toggle',
    keywords: ['gyro', 'gyroscope', 'tilt', 'mobile', 'tub', 'balls', 'sensor'],
    previewKind: 'tub-3d',
  },
  {
    id: 'objectListMode',
    category: 'turntable',
    label: 'Object List Display Mode',
    description: 'Choose between Flat Circle dial, 3D Standing Polygon Cylinder carousel, or clean List view for Projects, Credentials & Academics.',
    path: 'layout.objectListMode',
    control: 'select',
    previewKind: 'turntable-order',
    options: [
      { value: 'flat-circle', label: 'Flat Circle Dial (Classic)' },
      { value: 'cylinder', label: '3D Standing Polygon Cylinder' },
      { value: 'list', label: 'Clean List View' },
    ],
    keywords: ['dial', 'carousel', 'cylinder', 'polygon', 'circle', 'list', 'modal', 'certificates', 'projects'],
  },
  {
    id: 'dialRadiusProjects',
    category: 'turntable',
    label: 'Projects Dial / Cylinder Radius',
    description: 'Controls how wide the Projects circular dial or standing cylinder spreads cards apart.',
    path: 'layout.dialRadiusProjects',
    control: 'range',
    previewKind: 'turntable-size',
    min: 100,
    max: 620,
    step: 8,
    unit: 'px',
    keywords: ['radius', 'projects', 'dial', 'spacing', 'circle', 'cylinder'],
  },
  {
    id: 'dialRadiusCredentials',
    category: 'turntable',
    label: 'Credentials Dial / Cylinder Radius',
    description: 'Controls how wide the Credentials circular dial or standing cylinder spreads cards apart.',
    path: 'layout.dialRadiusCredentials',
    control: 'range',
    previewKind: 'turntable-size',
    min: 100,
    max: 620,
    step: 8,
    unit: 'px',
    keywords: ['radius', 'credentials', 'certificates', 'dial', 'spacing', 'circle', 'cylinder'],
  },
  {
    id: 'dialRadiusAcademics',
    category: 'turntable',
    label: 'Academics Dial / Cylinder Radius',
    description: 'Controls how wide the Academics circular dial or standing cylinder spreads cards apart.',
    path: 'layout.dialRadiusAcademics',
    control: 'range',
    previewKind: 'turntable-size',
    min: 100,
    max: 620,
    step: 8,
    unit: 'px',
    keywords: ['radius', 'academics', 'education', 'dial', 'spacing', 'circle', 'cylinder'],
  },
  {
    id: 'dialCardForwardZ',
    category: 'turntable',
    label: 'Card Z-Axis Forward Focus',
    description: 'Moves 3D carousel & cylindrical cards forward toward the viewer so the active middle card stays in crisp classic focus.',
    path: 'layout.dialCardForwardZ',
    control: 'range',
    previewKind: 'turntable-size',
    min: 0,
    max: 260,
    step: 5,
    unit: 'px',
    keywords: ['z-axis', 'forward', 'focus', 'middle card', 'pov', 'dial', 'cylinder', 'depth'],
  },
  {
    id: 'heroTextAlign',
    category: 'typography',
    label: 'Hero Text Alignment',
    description: 'Align hero headline and bio text left, center, or right.',
    path: 'layout.heroTextAlign',
    control: 'select',
    previewKind: 'font-display',
    options: [
      { value: 'left', label: 'Left Align' },
      { value: 'center', label: 'Center Align' },
      { value: 'right', label: 'Right Align' },
    ],
    keywords: ['align', 'left', 'center', 'right', 'hero', 'text', 'typography'],
  },
  {
    id: 'scrollAnimationMode',
    category: 'turntable',
    label: 'Scroll & Swipe Animation Style',
    description: 'Default Normal mode disables mobile rubber-banding; pick Rubber Band, Inertia Glide, or Snap Detent for custom feel.',
    path: 'layout.scrollAnimationMode',
    control: 'select',
    previewKind: 'turntable-order',
    options: [
      { value: 'normal', label: 'Normal (Crisp, No Mobile Rubber-Band)' },
      { value: 'rubber-band', label: 'Elastic Rubber-Band' },
      { value: 'inertia-glide', label: 'Smooth Inertia Glide' },
      { value: 'snap-detent', label: 'Magnetic Snap Detent' },
    ],
    keywords: ['scroll', 'animation', 'rubber', 'band', 'inertia', 'detent', 'mobile', 'swipe'],
  },
  {
    id: 'portraitOutline',
    category: 'media',
    label: 'Hero PNG Portrait Outline',
    description: 'Add a clean customizable border/outline around the V2 PNG hero sticker.',
    path: 'layout.portraitOutline',
    control: 'select',
    previewKind: 'asset',
    options: [
      { value: 'none', label: 'No Outline' },
      { value: 'thin', label: 'Crisp Thin Outline (2px)' },
      { value: 'bold', label: 'Bold Sticker Outline (4px)' },
      { value: 'glow', label: 'Neon Accent Glow' },
    ],
    keywords: ['portrait', 'hero', 'sticker', 'outline', 'border', 'png', 'glow'],
  },
  {
    id: 'portraitOutlineColor',
    category: 'media',
    label: 'Hero Portrait Outline Color',
    description: 'Custom hex color for the PNG hero portrait outline (leave default or pick accent/ink).',
    path: 'layout.portraitOutlineColor',
    control: 'color',
    previewKind: 'color-accent',
    keywords: ['portrait', 'outline', 'border', 'color', 'sticker'],
  },
  {
    id: 'showGridCrosshairs',
    category: 'layout',
    label: 'Center Difference Crosshair (+)',
    description: 'Fixed mix-blend-mode crosshair at screen center (click toggles debug wireframe).',
    path: 'layout.showGridCrosshairs',
    control: 'toggle',
    previewKind: 'crosshair',
    keywords: ['crosshair', 'plus', 'center icon', 'wireframe', 'debug', 'blend mode'],
  },
  {
    id: 'showPortrait',
    category: 'layout',
    label: 'Show Bio Circle / Portrait',
    description: 'Display the signal circle (and uploaded portrait if set) on the Bio slide.',
    path: 'layout.showPortrait',
    control: 'toggle',
    previewKind: 'circle',
    keywords: ['portrait', 'photo', 'avatar', 'bio circle', 'yellow circle'],
  },
  {
    id: 'enablePhysicsBalls',
    category: 'layout',
    label: 'Enable Scroll-Zoom Motion',
    description: 'Toggle dynamic zoom-out during turntable turns and pop-up on snap.',
    path: 'layout.enablePhysicsBalls',
    control: 'toggle',
    previewKind: 'turntable-arc',
    keywords: ['zoom animation', 'scroll shrink', 'motion', 'turn zoom'],
  },
  {
    id: 'heroEyebrow',
    category: 'copy',
    label: 'Bio Slide Top Label',
    description: 'Floating label above the Bio slide.',
    path: 'copy.heroEyebrow',
    control: 'text',
    previewKind: 'text',
    keywords: ['bio label', 'eyebrow', 'tagline', 'role'],
  },
  {
    id: 'heroTitlePrimary',
    category: 'copy',
    label: 'First Name (Bio Line 1)',
    description: 'First name in the stacked clip-reveal bio.',
    path: 'copy.heroTitlePrimary',
    control: 'text',
    previewKind: 'text',
    keywords: ['first name', 'name', 'karthikeya', 'bio'],
  },
  {
    id: 'heroTitleItalic',
    category: 'copy',
    label: 'Last Name',
    description: 'Author surname metadata.',
    path: 'copy.heroTitleItalic',
    control: 'text',
    previewKind: 'text',
    keywords: ['last name', 'surname', 'ganugula', 'bio'],
  },
  {
    id: 'heroBioLines',
    category: 'copy',
    label: 'Hero Slide Stacked Bio Lines',
    description: 'Editable line-by-line text displayed inside the initial Hero slide (one line per row).',
    path: 'copy.heroBioLines',
    control: 'textarea',
    previewKind: 'text',
    keywords: ['hero text', 'bio text', 'initial slide', 'edit hero', 'lines', 'headline', 'intro copy', 'bio lines'],
  },
  {
    id: 'heroSubText',
    category: 'copy',
    label: 'Hero Slide Sub-Role ("CS Undergrad")',
    description: 'Independent text below your name so hover name animations never wobble it.',
    path: 'layout.heroSubText',
    control: 'text',
    previewKind: 'text',
    keywords: ['cs undergrad', 'hero sub', 'subtitle', 'subrole', 'slide 1', 'headline'],
  },
  {
    id: 'heroSubX',
    category: 'layout',
    label: 'Hero Sub-Role Left Margin (%)',
    description: 'Horizontal offset inside Slide 1 for "CS Undergrad" (default 4.8% left-aligned).',
    path: 'layout.heroSubX',
    control: 'range',
    previewKind: 'font-scale',
    min: 2,
    max: 75,
    step: 0.4,
    unit: '%',
    keywords: ['cs undergrad', 'x', 'left', 'margin', 'position', 'hero sub'],
  },
  {
    id: 'heroSubY',
    category: 'layout',
    label: 'Hero Sub-Role Top Position (%)',
    description: 'Vertical offset inside Slide 1 for "CS Undergrad" (default 36%).',
    path: 'layout.heroSubY',
    control: 'range',
    previewKind: 'font-scale',
    min: 10,
    max: 82,
    step: 0.5,
    unit: '%',
    keywords: ['cs undergrad', 'y', 'top', 'position', 'hero sub'],
  },
  {
    id: 'heroSubScale',
    category: 'layout',
    label: 'Hero Sub-Role Scale',
    description: 'Scale multiplier for "CS Undergrad" on Slide 1.',
    path: 'layout.heroSubScale',
    control: 'range',
    previewKind: 'font-scale',
    min: 0.5,
    max: 2,
    step: 0.05,
    unit: 'x',
    keywords: ['cs undergrad', 'scale', 'size', 'hero sub'],
  },
  {
    id: 'heroSubAlign',
    category: 'layout',
    label: 'Hero Sub-Role Alignment',
    description: 'Text alignment of "CS Undergrad" on Slide 1.',
    path: 'layout.heroSubAlign',
    control: 'select',
    previewKind: 'text',
    options: [
      { value: 'left', label: 'Left Aligned' },
      { value: 'center', label: 'Center' },
      { value: 'right', label: 'Right Aligned' },
    ],
    keywords: ['cs undergrad', 'align', 'left', 'hero sub'],
  },
  {
    id: 'practiceEyebrow',
    category: 'copy',
    label: 'Experience Slide Label',
    description: 'Floating label above the Experience slide.',
    path: 'copy.practiceEyebrow',
    control: 'text',
    previewKind: 'text',
    keywords: ['experience label', 'internship', 'work'],
  },
  {
    id: 'practiceRole',
    category: 'copy',
    label: 'Internship / Experience Role',
    description: 'Role title displayed on /academics and resume.',
    path: 'copy.practiceRole',
    control: 'text',
    previewKind: 'text',
    keywords: ['job title', 'intern', 'role', 'work experience'],
  },
  {
    id: 'practiceOrg',
    category: 'copy',
    label: 'Organization / Lab',
    description: 'Company or research lab name.',
    path: 'copy.practiceOrg',
    control: 'text',
    previewKind: 'text',
    keywords: ['company', 'lab', 'forest ecology', 'srmap', 'organization'],
  },
  {
    id: 'practicePeriod',
    category: 'copy',
    label: 'Experience Period',
    description: 'Internship date range.',
    path: 'copy.practicePeriod',
    control: 'text',
    previewKind: 'text',
    keywords: ['dates', 'duration', 'internship dates', 'period'],
  },
  {
    id: 'practiceSummary',
    category: 'copy',
    label: 'Experience Impact Summary',
    description: 'Detailed work experience summary.',
    path: 'copy.practiceSummary',
    control: 'textarea',
    previewKind: 'text',
    keywords: ['experience description', 'summary', 'work details'],
  },
  {
    id: 'projectsEyebrow',
    category: 'copy',
    label: 'Projects Slide Label',
    description: 'Floating label above the Projects slide.',
    path: 'copy.projectsEyebrow',
    control: 'text',
    previewKind: 'text',
    keywords: ['projects label', 'works', 'builds'],
  },
  {
    id: 'projectsHeading',
    category: 'copy',
    label: 'Projects Page Heading',
    description: 'Main heading on /projects.',
    path: 'copy.projectsHeading',
    control: 'text',
    previewKind: 'text',
    keywords: ['projects title', 'projects heading'],
  },
  {
    id: 'academicsEyebrow',
    category: 'copy',
    label: 'Academics Slide Label',
    description: 'Floating label above the Academics slide.',
    path: 'copy.academicsEyebrow',
    control: 'text',
    previewKind: 'text',
    keywords: ['academics label', 'education', 'college'],
  },
  {
    id: 'academicsHeading',
    category: 'copy',
    label: 'Academics Page Heading',
    description: 'Main heading on /academics.',
    path: 'copy.academicsHeading',
    control: 'text',
    previewKind: 'text',
    keywords: ['academics title', 'education heading'],
  },
  {
    id: 'credentialsEyebrow',
    category: 'copy',
    label: 'Credentials Slide Label',
    description: 'Floating label above the Credentials slide.',
    path: 'copy.credentialsEyebrow',
    control: 'text',
    previewKind: 'text',
    keywords: ['certificates', 'badges', 'credentials label'],
  },
  {
    id: 'skillsHeading',
    category: 'copy',
    label: 'Skills Page Heading',
    description: 'Main heading on /skills.',
    path: 'copy.skillsHeading',
    control: 'text',
    previewKind: 'text',
    keywords: ['skills title', 'tech stack heading'],
  },
  {
    id: 'footerHeadline',
    category: 'copy',
    label: 'Manifesto Slide Statement',
    description: 'Period-separated lines inside the Signal Accent Manifesto slide.',
    path: 'copy.footerHeadline',
    control: 'textarea',
    previewKind: 'text',
    keywords: ['manifesto', 'quote', 'yellow slide', 'footer headline', 'statement'],
  },
  {
    id: 'githubUrl',
    category: 'links',
    label: 'GitHub Profile URL',
    description: 'Contact sheet GitHub link (https://...).',
    path: 'links.githubUrl',
    control: 'text',
    previewKind: 'text',
    keywords: ['github', 'git', 'code', 'social', 'contact link'],
  },
  {
    id: 'linkedinUrl',
    category: 'links',
    label: 'LinkedIn Profile URL',
    description: 'Contact sheet LinkedIn link (https://...).',
    path: 'links.linkedinUrl',
    control: 'text',
    previewKind: 'text',
    keywords: ['linkedin', 'network', 'social', 'contact link'],
  },
  {
    id: 'instagramUrl',
    category: 'links',
    label: 'Instagram Profile URL',
    description: 'Contact sheet Instagram link (https://...).',
    path: 'links.instagramUrl',
    control: 'text',
    previewKind: 'text',
    keywords: ['instagram', 'ig', 'social', 'contact link'],
  },
  {
    id: 'leetcodeUrl',
    category: 'links',
    label: 'LeetCode Profile URL',
    description: 'Contact sheet LeetCode link (https://...).',
    path: 'links.leetcodeUrl',
    control: 'text',
    previewKind: 'text',
    keywords: ['leetcode', 'cp', 'competitive programming', 'dsa', 'contact link'],
  },
  {
    id: 'kaggleUrl',
    category: 'links',
    label: 'Kaggle Profile URL',
    description: 'Contact sheet & finale Kaggle link (https://www.kaggle.com/...).',
    path: 'links.kaggleUrl',
    control: 'text',
    previewKind: 'text',
    keywords: ['kaggle', 'ml', 'data science', 'competitions', 'contact link'],
  },
  {
    id: 'portraitLinkUrl',
    category: 'links',
    label: 'Hero Portrait Click Link URL',
    description: 'Target URL opened when clicking the hero portrait sticker (defaults to Instagram if left blank).',
    path: 'assets.portraitLinkUrl',
    control: 'text',
    previewKind: 'text',
    keywords: ['portrait link', 'sticker link', 'instagram link', 'bio click', 'avatar url'],
  },
  {
    id: 'languages',
    category: 'skills',
    label: 'Programming Languages',
    description: 'Comma-separated languages rendered on /skills.',
    path: 'skills.languages',
    control: 'textarea',
    previewKind: 'text',
    keywords: ['python', 'typescript', 'java', 'c', 'languages', 'skills'],
  },
  {
    id: 'systemsAndWeb',
    category: 'skills',
    label: 'Frontend, Backend & Tools',
    description: 'Comma-separated frameworks, databases, and tools.',
    path: 'skills.systemsAndWeb',
    control: 'textarea',
    previewKind: 'text',
    keywords: ['react', 'nextjs', 'flask', 'node', 'docker', 'mongodb', 'skills'],
  },
  {
    id: 'aiAndData',
    category: 'skills',
    label: 'AI / ML & Core Design',
    description: 'Comma-separated AI/ML and CS fundamentals.',
    path: 'skills.aiAndData',
    control: 'textarea',
    previewKind: 'text',
    keywords: ['pytorch', 'tensorflow', 'opencv', 'computer vision', 'ai', 'ml', 'skills'],
  },
  {
    id: 'useHanddrawnBalls',
    category: 'layout',
    label: 'Hand-Drawn Grayscale Balls Art',
    description: 'Render your 10 hand-drawn grayscale balls colored by theme or custom colors across V2 (background, tub, and loader).',
    path: 'layout.useHanddrawnBalls',
    control: 'toggle',
    previewKind: 'spheres',
    keywords: ['balls', 'handdrawn', 'grayscale', 'doodles', 'spheres', 'tub', 'drawn balls'],
  },
  {
    id: 'competitiveProgramming',
    category: 'skills',
    label: 'Achievements & Records',
    description: 'Pipe-separated (|) achievements rendered on /skills.',
    path: 'skills.competitiveProgramming',
    control: 'textarea',
    previewKind: 'text',
    keywords: ['achievements', 'chess', 'karate', 'taekwondo', 'records', 'olympiad', 'marathon'],
  },
  {
    id: 'portraitUrl',
    category: 'media',
    label: 'Hero Portrait Sticker PNG',
    description: 'Upload a background-removed PNG portrait; Admin automatically renders a permanent contrast outline halo around the silhouette edges.',
    path: 'assets.portraitUrl',
    control: 'asset',
    previewKind: 'asset',
    assetKind: 'portrait',
    accept: 'image/png,image/webp,image/jpeg',
    keywords: ['photo', 'picture', 'headshot', 'portrait', 'sticker', 'png', 'cutout', 'halo', 'outline', 'avatar', 'upload'],
  },
  {
    id: 'bannerUrl',
    category: 'media',
    label: 'Experience Visual Media',
    description: 'Upload PNG/JPG/WebP visual shown on /academics.',
    path: 'assets.bannerUrl',
    control: 'asset',
    previewKind: 'asset',
    assetKind: 'banner',
    accept: 'image/png,image/jpeg,image/webp',
    keywords: ['banner', 'image', 'experience photo', 'lab photo', 'upload'],
  },
  {
    id: 'backgroundWallpaperUrl',
    category: 'media',
    label: 'Site Background Wallpaper (Auto-Matches Theme & Balls)',
    description: 'Upload a wallpaper image to set as the page background and automatically extract harmonious colors for balls, sheets, and accents.',
    path: 'assets.backgroundWallpaperUrl',
    control: 'asset',
    previewKind: 'asset',
    assetKind: 'backgroundWallpaper',
    accept: 'image/png,image/jpeg,image/webp',
    keywords: ['wallpaper', 'background image', 'page background', 'theme colors', 'auto color', 'extract colors', 'ball color match'],
  },
  {
    id: 'wallpaperOpacity',
    category: 'colors',
    label: 'Background Wallpaper Intensity',
    description: 'Controls visibility blend of the uploaded background wallpaper against the page backdrop color.',
    path: 'layout.wallpaperOpacity',
    control: 'range',
    previewKind: 'color-bg',
    min: 0.1,
    max: 1.0,
    step: 0.05,
    keywords: ['wallpaper opacity', 'background intensity', 'backdrop blend', 'wallpaper'],
  },
  {
    id: 'enableWeatherEffects',
    category: 'layout',
    label: 'Seasonal & Atmospheric Weather',
    description: 'Toggle ambient wind breezes, atmospheric edge glow, and falling particles (Autumn leaves, Snowflakes, Sakura, Rain, Fireflies).',
    path: 'layout.enableWeatherEffects',
    control: 'toggle',
    previewKind: 'spheres',
    keywords: ['weather', 'fall', 'autumn', 'snow', 'rain', 'leaves', 'cherry blossom', 'fireflies', 'season', 'wind', 'ambient glow'],
  },
  {
    id: 'weatherMode',
    category: 'layout',
    label: 'Weather & Atmosphere Preset',
    description: 'Choose the active weather environment (breezes, lighting warmth/chill, and particle style).',
    path: 'layout.weatherMode',
    control: 'select',
    previewKind: 'color-bg',
    options: [
      { value: 'fall', label: 'Autumn Fall (Warm Dusk Glow + Breeze + Dried Leaves)' },
      { value: 'snow', label: 'Winter Snow (Cool Frost Glow + Snowflakes)' },
      { value: 'cherry-blossom', label: 'Spring Blossom (Blush Light + Drifting Petals)' },
      { value: 'rain', label: 'Monsoon Rain (Moody Slate Glow + Slanted Raindrops)' },
      { value: 'fireflies', label: 'Summer Dusk (Golden Twilight + Drifting Fireflies)' },
    ],
    keywords: ['weather mode', 'fall leaves', 'snowfall', 'rain', 'cherry blossom', 'fireflies', 'season preset'],
  },
  {
    id: 'weatherIntensity',
    category: 'layout',
    label: 'Weather Breeze & Particle Density',
    description: 'Controls wind drift strength and density of leaves, snowflakes, petals, raindrops, or fireflies.',
    path: 'layout.weatherIntensity',
    control: 'range',
    previewKind: 'spheres',
    min: 0.3,
    max: 2.0,
    step: 0.1,
    unit: '×',
    keywords: ['weather density', 'snow amount', 'breeze speed', 'leaf count', 'intensity'],
  },
  {
    id: 'weatherGlowIntensity',
    category: 'layout',
    label: 'Weather Lighting & Glow Drama',
    description: 'Adjusts intensity of warm autumn sunbeams, icy snowfall glow, storm shadows, and atmospheric haze.',
    path: 'layout.weatherGlowIntensity',
    control: 'range',
    previewKind: 'color-accent',
    min: 0.2,
    max: 2.0,
    step: 0.1,
    unit: '×',
    keywords: ['lighting intensity', 'dramatic glow', 'sunlight', 'weather brightness', 'bloom', 'glow'],
  },
  {
    id: 'weatherAmbientGlow',
    category: 'layout',
    label: 'Atmospheric Lighting Tint & Glow',
    description: 'Adds warm amber autumn light, crisp icy winter vignette, or pastel dusk wash matching the weather preset.',
    path: 'layout.weatherAmbientGlow',
    control: 'toggle',
    previewKind: 'color-accent',
    keywords: ['weather lighting', 'warm glow', 'cold lighting', 'ambient tint'],
  },
  {
    id: 'tubLogoUrl',
    category: 'media',
    label: '3D Intro Tub Main Logo PNG',
    description: 'Upload a custom PNG logo to stamp onto the front wall of the 3D intro vessel (replaces default GK. emblem when set).',
    path: 'assets.tubLogoUrl',
    control: 'asset',
    previewKind: 'tub-3d',
    assetKind: 'tubLogo',
    accept: 'image/png,image/webp,image/jpeg',
    keywords: ['main logo', 'tub logo', 'gk', 'kg', 'png logo', 'intro logo', 'brand mark', 'vessel logo'],
  },
  {
    id: 'skillLogos',
    category: 'media',
    label: 'Skill Logo PNGs for Spheres',
    description: 'Upload transparent PNG skill logos (C, C++, Java, React, Python, etc.) to randomly stamp across background & tub spheres.',
    path: 'assets.skillLogos',
    control: 'skillLogos',
    previewKind: 'spheres',
    accept: 'image/png,image/webp,image/jpeg',
    keywords: ['skill logos', 'c', 'c++', 'java', 'python', 'png', 'upload icons', 'ball stickers'],
  },
  {
    id: 'resumePdfUrl',
    category: 'media',
    label: 'Static Resume PDF Fallback',
    description: 'Optional uploaded PDF resume.',
    path: 'assets.resumePdfUrl',
    control: 'asset',
    previewKind: 'asset',
    assetKind: 'resumePdf',
    accept: 'application/pdf',
    keywords: ['pdf', 'resume upload', 'cv file', 'document'],
  },
];
