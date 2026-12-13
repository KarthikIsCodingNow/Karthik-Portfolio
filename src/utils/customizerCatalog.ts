import { SiteCustomization } from '../types/portfolio';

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

export type CustomizerCategory =
  | 'all'
  | 'colors'
  | 'typography'
  | 'hero'
  | 'marquee'
  | 'sections'
  | 'navigation'
  | 'cta_footer'
  | 'motion';

export interface CustomizerFieldMeta {
  key: keyof SiteCustomization;
  label: string;
  category: Exclude<CustomizerCategory, 'all'>;
  type: 'color' | 'text' | 'textarea' | 'number' | 'select' | 'url' | 'boolean';
  description: string;
  keywords: string[];
  relatedKeys?: Array<keyof SiteCustomization>;
  min?: number;
  max?: number;
  step?: number;
  options?: string[];
  placeholder?: string;
}

export const CUSTOMIZER_CATEGORIES: Array<{
  id: CustomizerCategory;
  label: string;
}> = [
  { id: 'all', label: 'ALL ELEMENTS' },
  { id: 'colors', label: 'COLORS & THEME' },
  { id: 'hero', label: 'HERO' },
  { id: 'typography', label: 'TYPOGRAPHY & SIZES' },
  { id: 'marquee', label: 'MARQUEE' },
  { id: 'sections', label: 'SECTIONS & INTERNSHIP' },
  { id: 'navigation', label: 'NAV & SOCIAL LINKS' },
  { id: 'cta_footer', label: 'CTA & FOOTER' },
  { id: 'motion', label: 'MOTION & BORDERS' },
];

export const PALETTE_PRESETS: Array<{
  name: string;
  primaryBg: string;
  secondaryBg: string;
  accentColor: string;
  accentSecondary: string;
  swatches: string[];
}> = [
  {
    name: 'VELVET MAROON & TERRACOTTA (DEFAULT)',
    primaryBg: '#380B12',
    secondaryBg: '#F5EFEA',
    accentColor: '#D96B43',
    accentSecondary: '#8E3B46',
    swatches: ['#380B12', '#F5EFEA', '#D96B43', '#8E3B46'],
  },
  {
    name: 'ESPRESSO & WARM LINEN (BEIGE / BROWN)',
    primaryBg: '#3B2314',
    secondaryBg: '#F5EBDD',
    accentColor: '#C68B59',
    accentSecondary: '#8C5A3C',
    swatches: ['#3B2314', '#F5EBDD', '#C68B59', '#8C5A3C'],
  },
  {
    name: 'SANDSTONE & UMBER (BEIGE / OLIVE)',
    primaryBg: '#4A3423',
    secondaryBg: '#EFE4D2',
    accentColor: '#B86F38',
    accentSecondary: '#5F7453',
    swatches: ['#4A3423', '#EFE4D2', '#B86F38', '#5F7453'],
  },
  {
    name: 'TOASTED ALMOND & COCOA',
    primaryBg: '#2E1E17',
    secondaryBg: '#E8D8C3',
    accentColor: '#D49A6A',
    accentSecondary: '#4E7A74',
    swatches: ['#2E1E17', '#E8D8C3', '#D49A6A', '#4E7A74'],
  },
  {
    name: 'LA PLAGE ET LA MER',
    primaryBg: '#105783',
    secondaryBg: '#F4EAD2',
    accentColor: '#0D7BA4',
    accentSecondary: '#CDAE72',
    swatches: ['#105783', '#F4EAD2', '#0D7BA4', '#CDAE72', '#D5B981'],
  },
  {
    name: 'BLIND LIGHT COASTAL',
    primaryBg: '#3A6D89',
    secondaryBg: '#F8F5EA',
    accentColor: '#C97B53',
    accentSecondary: '#669AA8',
    swatches: ['#3A6D89', '#F8F5EA', '#C97B53', '#669AA8', '#E1CEAB'],
  },
  {
    name: 'DUSK HORIZON',
    primaryBg: '#232A2F',
    secondaryBg: '#EAE6DF',
    accentColor: '#7B9E89',
    accentSecondary: '#C7826B',
    swatches: ['#232A2F', '#EAE6DF', '#7B9E89', '#C7826B', '#8D9092'],
  },
  {
    name: 'FOREST & TERRACOTTA',
    primaryBg: '#132A20',
    secondaryBg: '#F3ECE1',
    accentColor: '#D1603D',
    accentSecondary: '#588157',
    swatches: ['#132A20', '#F3ECE1', '#D1603D', '#588157'],
  },
  {
    name: 'COBALT ARCHIVE',
    primaryBg: '#10244A',
    secondaryBg: '#F4F1EA',
    accentColor: '#E07A5F',
    accentSecondary: '#3D5A80',
    swatches: ['#10244A', '#F4F1EA', '#E07A5F', '#3D5A80'],
  },
  {
    name: 'MIDNIGHT INDIGO & SILVER',
    primaryBg: '#0B0F1A',
    secondaryBg: '#EEF2F9',
    accentColor: '#6366F1',
    accentSecondary: '#38BDF8',
    swatches: ['#0B0F1A', '#EEF2F9', '#6366F1', '#38BDF8'],
  },
  {
    name: 'EMERALD NOIR & MINT',
    primaryBg: '#0C1A15',
    secondaryBg: '#F2F7F5',
    accentColor: '#10B981',
    accentSecondary: '#059669',
    swatches: ['#0C1A15', '#F2F7F5', '#10B981', '#059669'],
  },
  {
    name: 'CYBER COBALT & PAPER',
    primaryBg: '#0F172A',
    secondaryBg: '#F8FAFC',
    accentColor: '#0055FF',
    accentSecondary: '#0EA5E9',
    swatches: ['#0F172A', '#F8FAFC', '#0055FF', '#0EA5E9'],
  },
  {
    name: 'SUNSET TERRACOTTA & SAND',
    primaryBg: '#2C1810',
    secondaryBg: '#F6EDE7',
    accentColor: '#D95338',
    accentSecondary: '#E09F3E',
    swatches: ['#2C1810', '#F6EDE7', '#D95338', '#E09F3E'],
  },
  {
    name: 'OBSIDIAN & GOLD',
    primaryBg: '#111113',
    secondaryBg: '#F5F2EB',
    accentColor: '#EAB308',
    accentSecondary: '#F59E0B',
    swatches: ['#111113', '#F5F2EB', '#EAB308', '#F59E0B'],
  },
  {
    name: 'KINETIC ELECTRIC',
    primaryBg: '#000000',
    secondaryBg: '#FFFFFF',
    accentColor: '#FF4D00',
    accentSecondary: '#FF8A00',
    swatches: ['#000000', '#FFFFFF', '#FF4D00', '#FF8A00'],
  },
  {
    name: 'INK & CORAL',
    primaryBg: '#111111',
    secondaryBg: '#F8F7F4',
    accentColor: '#FF2A55',
    accentSecondary: '#FF7A00',
    swatches: ['#111111', '#F8F7F4', '#FF2A55', '#FF7A00'],
  },
  {
    name: 'COBALT GRID',
    primaryBg: '#0A192F',
    secondaryBg: '#F8FAFC',
    accentColor: '#1D4ED8',
    accentSecondary: '#00E5FF',
    swatches: ['#0A192F', '#F8FAFC', '#1D4ED8', '#00E5FF'],
  },
  {
    name: 'ACID LIME BRUTALIST',
    primaryBg: '#09090B',
    secondaryBg: '#FAFAFA',
    accentColor: '#C8FF00',
    accentSecondary: '#22C55E',
    swatches: ['#09090B', '#FAFAFA', '#C8FF00', '#22C55E'],
  },
  {
    name: 'TERRACOTTA CLAY',
    primaryBg: '#2E3A2F',
    secondaryBg: '#FAF5F0',
    accentColor: '#C85A32',
    accentSecondary: '#E6C2A3',
    swatches: ['#2E3A2F', '#FAF5F0', '#C85A32', '#E6C2A3'],
  },
  {
    name: 'VAULT NAVY & GOLD',
    primaryBg: '#0B1D3A',
    secondaryBg: '#F8FAFC',
    accentColor: '#C5A059',
    accentSecondary: '#1E3A5F',
    swatches: ['#0B1D3A', '#F8FAFC', '#C5A059', '#1E3A5F'],
  },
];

export const CUSTOMIZER_CATALOG: CustomizerFieldMeta[] = [
  {
    key: 'primaryBg',
    label: 'Primary Deep Color (Background / Maroon)',
    category: 'colors',
    type: 'color',
    description:
      'Main dark background for Hero, Credentials, CTA, Footer, and Admin Vault, plus inverted text and borders on light sections.',
    keywords: [
      'color',
      'colors',
      'palette',
      'theme',
      'maroon',
      'brown',
      'primary',
      'background',
      'dark',
    ],
    relatedKeys: ['secondaryBg', 'accentColor', 'accentSecondary', 'borderWidthPx'],
  },
  {
    key: 'secondaryBg',
    label: 'Secondary Light Color (Beige / Alabaster Surface)',
    category: 'colors',
    type: 'color',
    description:
      'Warm light surface color for Marquee, Projects, Skills, floating Nav Pill, and light typography on dark sections.',
    keywords: [
      'color',
      'colors',
      'palette',
      'theme',
      'alabaster',
      'beige',
      'cream',
      'linen',
      'light',
      'foreground',
    ],
    relatedKeys: ['primaryBg', 'accentColor', 'accentSecondary', 'borderWidthPx'],
  },
  {
    key: 'accentColor',
    label: 'Primary Vivid Accent (Tags, Kickers & Highlights)',
    category: 'colors',
    type: 'color',
    description:
      'Pop accent color used for section kickers, metric highlights, active hover states, profile halo, and pill accents.',
    keywords: [
      'accent',
      'highlight',
      'colorful',
      'vivid',
      'badge',
      'kicker',
      'color',
      'theme',
      'palette',
    ],
    relatedKeys: ['accentSecondary', 'primaryBg', 'secondaryBg'],
  },
  {
    key: 'accentSecondary',
    label: 'Secondary Accent (Borders, Labels & Contrast)',
    category: 'colors',
    type: 'color',
    description:
      'Supporting color tone used for secondary tags, subtle divider highlights, and multi-tone card metadata.',
    keywords: [
      'accent',
      'secondary accent',
      'colorful',
      'tone',
      'color',
      'theme',
      'palette',
    ],
    relatedKeys: ['accentColor', 'primaryBg', 'secondaryBg', 'heroHaloColor'],
  },
  {
    key: 'enableHeroHalo',
    label: 'Enable Hero PNG & Title Halo',
    category: 'colors',
    type: 'boolean',
    description: 'Toggle the glowing halo behind the hero PNG sticker and hero title text (off by default).',
    keywords: ['halo', 'glow', 'toggle', 'enable', 'hero', 'png', 'title'],
    relatedKeys: ['heroHaloColor', 'heroHaloIntensity'],
  },
  {
    key: 'heroTextAlign',
    label: 'Hero Text Alignment',
    category: 'typography',
    type: 'select',
    options: ['left', 'center', 'right'],
    description: 'Align hero headline and subtitle left, center, or right.',
    keywords: ['align', 'left', 'center', 'right', 'hero', 'text'],
    relatedKeys: ['heroTitleLine1', 'heroTitleLine2'],
  },
  {
    key: 'heroHaloColor',
    label: 'Hero PNG & Title Halo Color',
    category: 'colors',
    type: 'color',
    description:
      'Shared halo glow rendered behind both the hero title text and the hero PNG sticker (preset to match your theme accent).',
    keywords: [
      'halo',
      'glow',
      'hero',
      'png',
      'sticker',
      'title',
      'accent',
      'color',
      'hover',
      '3d',
    ],
    relatedKeys: ['heroHaloIntensity', 'accentColor', 'heroPortraitUrl', 'heroTitleLine1'],
  },
  {
    key: 'heroHaloIntensity',
    label: 'Hero Halo Intensity (0 = Off, 1 = Theme Default, 2 = Strong)',
    category: 'hero',
    type: 'number',
    min: 0,
    max: 2,
    step: 0.1,
    description:
      'Adjusts the halo glow strength baked into the Hero PNG sticker and title text.',
    keywords: ['halo', 'glow', 'intensity', 'strength', 'hero', 'png', 'title'],
    relatedKeys: ['heroHaloColor', 'heroPortraitUrl', 'heroPortraitScale'],
  },
  {
    key: 'heroTitleLine1',
    label: 'Hero Headline — Line 1',
    category: 'hero',
    type: 'text',
    description: 'First line of the giant centered uppercase display headline.',
    keywords: [
      'hero',
      'title',
      'headline',
      'heading',
      'big text',
      'banner',
      'header',
      'main',
      'display',
      'first line',
    ],
    relatedKeys: ['heroTitleLine2', 'heroSizeVw', 'heroKicker'],
  },
  {
    key: 'heroTitleLine2',
    label: 'Hero Headline — Line 2',
    category: 'hero',
    type: 'text',
    description:
      'Second line of the giant centered hero headline (leave blank for a single-line headline).',
    keywords: [
      'hero',
      'title',
      'headline',
      'heading',
      'big text',
      'display',
      'second line',
    ],
    relatedKeys: ['heroTitleLine1', 'heroSizeVw'],
  },
  {
    key: 'heroRevealText',
    label: 'Hero Scroll Fade-In Subtext',
    category: 'hero',
    type: 'text',
    description:
      'Uppercase tagline that fades into the hero center once the title and portrait Genie-minimize on scroll (e.g. CS MAJOR · AI & COMPUTER VISION SYSTEMS).',
    keywords: ['hero', 'fade', 'subtext', 'reveal', 'cs major', 'genie', 'scroll'],
    relatedKeys: ['heroTitleLine1', 'heroPortraitUrl'],
  },
  {
    key: 'heroKicker',
    label: 'Hero Top Kicker Override',
    category: 'hero',
    type: 'text',
    placeholder: 'Leave blank to auto-use Name · Degree · Institution',
    description:
      'Small uppercase Space Mono line centered directly above the hero headline.',
    keywords: [
      'hero',
      'kicker',
      'eyebrow',
      'subtitle',
      'name',
      'degree',
      'top label',
    ],
    relatedKeys: ['heroTitleLine1', 'heroLocationLabel'],
  },
  {
    key: 'heroLocationLabel',
    label: 'Hero Bottom-Left Location Label',
    category: 'hero',
    type: 'text',
    description: 'Left metadata line beneath the 2px hero divider.',
    keywords: [
      'hero',
      'location',
      'based in',
      'vijayawada',
      'amaravati',
      'city',
      'metadata',
    ],
    relatedKeys: ['heroRightSub', 'scrollRingText'],
  },
  {
    key: 'heroRightSub',
    label: 'Hero Bottom-Right Stack Subline',
    category: 'hero',
    type: 'text',
    description: 'Right-aligned technology stack subline below the hero divider.',
    keywords: [
      'hero',
      'role',
      'stack',
      'subline',
      'right',
      'metadata',
      'pytorch',
      'tensorflow',
    ],
    relatedKeys: ['heroLocationLabel'],
  },
  {
    key: 'scrollRingText',
    label: 'Circular Scroll Indicator Text',
    category: 'hero',
    type: 'text',
    description:
      'Repeated uppercase phrase rendered along the 144px circular SVG textPath.',
    keywords: [
      'scroll',
      'indicator',
      'circle',
      'ring',
      'svg',
      'spin',
      'hero',
      'arrow',
    ],
    relatedKeys: ['scrollSpinSeconds', 'heroLocationLabel'],
  },
  {
    key: 'heroPortraitScale',
    label: 'Hero Portrait PNG Scale Multiplier',
    category: 'hero',
    type: 'number',
    min: 0.5,
    max: 2.2,
    step: 0.05,
    description:
      'Controls how large your foreground transparent PNG renders above the hero divider before funneling via the Genie scroll effect (0.5 to 2.2).',
    keywords: ['portrait', 'png', 'scale', 'size', 'hero', 'avatar', 'genie', 'photo'],
    relatedKeys: ['heroPortraitUrl', 'heroBannerUrl'],
  },
  {
    key: 'heroPortraitUrl',
    label: 'Hero Foreground Portrait PNG URL',
    category: 'hero',
    type: 'text',
    placeholder: 'Upload a transparent PNG below or paste /media/site/...',
    description:
      'Portrait PNG that emerges upward in front of the hero title and funnels via Genie animation into the top-right profile circle on scroll.',
    keywords: ['portrait', 'png', 'photo', 'avatar', 'profile', 'genie', 'hero'],
    relatedKeys: ['heroPortraitScale', 'resumePdfUrl'],
  },
  {
    key: 'heroBannerUrl',
    label: 'Hero Background Banner Image URL',
    category: 'hero',
    type: 'text',
    placeholder: 'Upload a banner image below or paste /media/site/...',
    description:
      'Optional atmospheric banner image layered cleanly behind the hero display title.',
    keywords: ['banner', 'hero', 'background', 'image', 'cover'],
    relatedKeys: ['heroTitleLine1', 'heroPortraitUrl'],
  },
  {
    key: 'resumePdfUrl',
    label: 'Resume PDF File URL (Profile Hover Card)',
    category: 'hero',
    type: 'text',
    placeholder: 'Upload Resume PDF below or paste /media/site/...',
    description:
      'Resume PDF opened directly when visitors hover on your top-right circular profile icon.',
    keywords: ['resume', 'cv', 'pdf', 'profile', 'hover', 'download'],
    relatedKeys: ['contactEmail', 'heroPortraitUrl'],
  },
  {
    key: 'displayFont',
    label: 'Display Headline Font',
    category: 'typography',
    type: 'select',
    options: [
      'Archivo Black',
      'Plus Jakarta Sans',
      'Instrument Serif',
      'Cormorant Garamond',
      'Space Mono',
      'Inter',
    ],
    description: 'Font family used for all uppercase display titles and marquee rows.',
    keywords: ['font', 'typography', 'display', 'archivo', 'heading', 'headline', 'typeface'],
    relatedKeys: ['heroSizeVw', 'marqueeSizeVw', 'ctaSizeVw'],
  },
  {
    key: 'monoFont',
    label: 'Metadata & Label Font',
    category: 'typography',
    type: 'select',
    options: ['Space Mono', 'JetBrains Mono', 'IBM Plex Mono', 'Inter'],
    description: 'Monospace typeface used for kickers, navigation pills, tags, and indices.',
    keywords: ['font', 'typography', 'mono', 'space mono', 'labels', 'tags', 'metadata'],
    relatedKeys: ['displayFont', 'bodyFont'],
  },
  {
    key: 'bodyFont',
    label: 'Body Paragraph Font',
    category: 'typography',
    type: 'select',
    options: ['Inter', 'Plus Jakarta Sans', 'Space Mono', 'IBM Plex Mono'],
    description: 'Typeface used for project summaries, internship descriptions, and subtitles.',
    keywords: ['font', 'typography', 'body', 'inter', 'paragraph', 'description', 'readability'],
    relatedKeys: ['displayFont', 'monoFont'],
  },
  {
    key: 'heroSizeVw',
    label: 'Hero Title Size (vw)',
    category: 'typography',
    type: 'number',
    min: 8,
    max: 24,
    step: 0.5,
    description: 'Viewport-width scale for the main hero headline (default 16vw).',
    keywords: ['size', 'vw', 'hero', 'title', 'scale', 'typography', 'font size'],
    relatedKeys: ['heroTitleLine1', 'marqueeSizeVw', 'ctaSizeVw'],
  },
  {
    key: 'marqueeSizeVw',
    label: 'Marquee Text Size (vw)',
    category: 'typography',
    type: 'number',
    min: 5,
    max: 16,
    step: 0.5,
    description: 'Viewport-width scale for the skewed marquee rows (default 10vw).',
    keywords: ['size', 'vw', 'marquee', 'ticker', 'scale', 'typography'],
    relatedKeys: ['marqueeRow1', 'marqueeSkewDeg'],
  },
  {
    key: 'ctaSizeVw',
    label: 'Giant CTA Heading Size (vw)',
    category: 'typography',
    type: 'number',
    min: 6,
    max: 20,
    step: 0.5,
    description: 'Viewport-width scale for the giant bottom CTA headline (default 14vw).',
    keywords: ['size', 'vw', 'cta', 'footer', 'heading', 'scale', 'typography'],
    relatedKeys: ['ctaLine1', 'ctaLine2'],
  },
  {
    key: 'marqueeRow1',
    label: 'Marquee Row 1 (Forward)',
    category: 'marquee',
    type: 'textarea',
    description: 'Primary deep-contrast scrolling ticker text.',
    keywords: ['marquee', 'ticker', 'scroll', 'skew', 'banner', 'skills', 'row 1'],
    relatedKeys: ['marqueeRow2', 'marqueeSkewDeg', 'marqueeSpeedSeconds'],
  },
  {
    key: 'marqueeRow2',
    label: 'Marquee Row 2 (Reverse / 70% Opacity)',
    category: 'marquee',
    type: 'textarea',
    description: 'Secondary reverse-scrolling ticker text at 70% opacity.',
    keywords: ['marquee', 'ticker', 'scroll', 'reverse', 'projects', 'row 2', 'opacity'],
    relatedKeys: ['marqueeRow1', 'marqueeSkewDeg', 'marqueeSpeedSeconds'],
  },
  {
    key: 'marqueeSkewDeg',
    label: 'Marquee Skew Angle (deg)',
    category: 'marquee',
    type: 'number',
    min: -6,
    max: 6,
    step: 0.5,
    description: 'Diagonal skew angle of the marquee band (default -2deg).',
    keywords: ['skew', 'angle', 'tilt', 'marquee', 'rotation', 'transform'],
    relatedKeys: ['marqueeRow1', 'marqueeSpeedSeconds'],
  },
  {
    key: 'systemsKicker',
    label: 'Systems Section Kicker',
    category: 'sections',
    type: 'text',
    description: 'Small uppercase label above the Work & Builds heading.',
    keywords: ['section', 'systems', 'work', 'projects', 'kicker', 'label'],
    relatedKeys: ['systemsHeading'],
  },
  {
    key: 'systemsHeading',
    label: 'Systems Section Heading',
    category: 'sections',
    type: 'text',
    description: 'Large uppercase heading for the Work & Projects list.',
    keywords: ['section', 'systems', 'work', 'projects', 'title', 'heading'],
    relatedKeys: ['systemsKicker'],
  },
  {
    key: 'internshipIndex',
    label: 'Featured Internship Index',
    category: 'sections',
    type: 'text',
    description: 'Leading card index number (default 00).',
    keywords: ['internship', 'experience', 'index', 'number', 'card'],
    relatedKeys: ['internshipTitle', 'internshipMeta'],
  },
  {
    key: 'internshipTitle',
    label: 'Featured Internship Title',
    category: 'sections',
    type: 'text',
    description: '7vw uppercase headline for the featured internship brutalist card.',
    keywords: ['internship', 'experience', 'title', 'forestry', 'srmap', 'work'],
    relatedKeys: ['internshipMeta', 'internshipSummary', 'internshipTags'],
  },
  {
    key: 'internshipMeta',
    label: 'Featured Internship Subtitle / Dates',
    category: 'sections',
    type: 'text',
    description: 'Lab, location, and date range displayed under the internship title.',
    keywords: ['internship', 'experience', 'dates', 'lab', 'srmap', 'amaravati'],
    relatedKeys: ['internshipTitle', 'internshipSummary'],
  },
  {
    key: 'internshipSummary',
    label: 'Featured Internship Description',
    category: 'sections',
    type: 'textarea',
    description: 'Paragraph describing your Smart Forestry & Tree Measurement internship.',
    keywords: ['internship', 'experience', 'summary', 'description', 'bio', 'tree', 'biomass'],
    relatedKeys: ['internshipTitle', 'internshipTags'],
  },
  {
    key: 'internshipTags',
    label: 'Featured Internship Pill Tags',
    category: 'sections',
    type: 'text',
    description: 'Comma-separated pill tags shown on the internship card.',
    keywords: ['internship', 'tags', 'pills', 'skills', 'tensorflow', 'vercel'],
    relatedKeys: ['internshipTitle', 'internshipSummary'],
  },
  {
    key: 'credentialsKicker',
    label: 'Credentials Section Kicker',
    category: 'sections',
    type: 'text',
    description: 'Small uppercase label above the Credentials heading.',
    keywords: ['credentials', 'certificates', 'cgpa', 'education', 'kicker'],
    relatedKeys: ['credentialsHeading'],
  },
  {
    key: 'credentialsHeading',
    label: 'Credentials Section Heading',
    category: 'sections',
    type: 'text',
    description: 'Large uppercase heading for Academics, CGPA & Certificates.',
    keywords: ['credentials', 'certificates', 'cgpa', 'education', 'heading', 'title'],
    relatedKeys: ['credentialsKicker'],
  },
  {
    key: 'benchmarksKicker',
    label: 'Benchmarks Section Kicker',
    category: 'sections',
    type: 'text',
    description: 'Small uppercase label above the Benchmarks heading.',
    keywords: ['benchmarks', 'skills', 'records', 'kicker', 'extra curricular'],
    relatedKeys: ['benchmarksHeading', 'benchmarksSub'],
  },
  {
    key: 'benchmarksHeading',
    label: 'Benchmarks Section Heading',
    category: 'sections',
    type: 'text',
    description: 'Large uppercase heading for Skills & Verified Records.',
    keywords: ['benchmarks', 'skills', 'records', 'title', 'heading'],
    relatedKeys: ['benchmarksKicker', 'benchmarksSub'],
  },
  {
    key: 'benchmarksSub',
    label: 'Benchmarks Section Subtitle',
    category: 'sections',
    type: 'textarea',
    description: 'Right-hand intro paragraph for the Benchmarks section.',
    keywords: ['benchmarks', 'skills', 'records', 'subtitle', 'description'],
    relatedKeys: ['benchmarksHeading'],
  },
  {
    key: 'navLogoText',
    label: 'Navigation Corner Monogram',
    category: 'navigation',
    type: 'text',
    description: 'Top-left sharp badge text (default KG.).',
    keywords: ['nav', 'navigation', 'logo', 'brand', 'monogram', 'header', 'top'],
    relatedKeys: ['navLinkSystems', 'navLinkCredentials'],
  },
  {
    key: 'navLinkSystems',
    label: 'Nav Pill Link — Systems',
    category: 'navigation',
    type: 'text',
    description: 'First link label inside the floating center navigation pill.',
    keywords: ['nav', 'navigation', 'pill', 'link', 'menu', 'systems'],
    relatedKeys: ['navLinkCredentials', 'navLinkBenchmarks', 'navLinkContact'],
  },
  {
    key: 'navLinkCredentials',
    label: 'Nav Pill Link — Credentials',
    category: 'navigation',
    type: 'text',
    description: 'Second link label inside the floating navigation pill.',
    keywords: ['nav', 'navigation', 'pill', 'link', 'menu', 'credentials'],
    relatedKeys: ['navLinkSystems', 'navLinkBenchmarks'],
  },
  {
    key: 'navLinkBenchmarks',
    label: 'Nav Pill Link — Benchmarks',
    category: 'navigation',
    type: 'text',
    description: 'Third link label inside the floating navigation pill.',
    keywords: ['nav', 'navigation', 'pill', 'link', 'menu', 'benchmarks'],
    relatedKeys: ['navLinkCredentials', 'navLinkContact'],
  },
  {
    key: 'navLinkContact',
    label: 'Nav Pill Link — Contact',
    category: 'navigation',
    type: 'text',
    description: 'Fourth link label inside the floating navigation pill.',
    keywords: ['nav', 'navigation', 'pill', 'link', 'menu', 'contact'],
    relatedKeys: ['navLinkBenchmarks', 'ctaPrimaryLabel'],
  },
  {
    key: 'showHeroSocialRail',
    label: 'Hero Right Vertical Icon Rail (Show / Hide)',
    category: 'hero',
    type: 'boolean',
    description:
      'Displays the vertical icon strip on the right edge of the Hero for LinkedIn, LeetCode, GitHub, Instagram, Mail, and Phone.',
    keywords: [
      'hero',
      'rail',
      'vertical',
      'icons',
      'social',
      'linkedin',
      'leetcode',
      'github',
      'instagram',
      'mail',
      'phone',
    ],
    relatedKeys: [
      'linkedinUrl',
      'leetcodeUrl',
      'githubUrl',
      'instagramUrl',
      'contactEmail',
      'contactPhone',
    ],
  },
  {
    key: 'linkedinUrl',
    label: 'LinkedIn Profile URL',
    category: 'navigation',
    type: 'url',
    description: 'Destination for the LinkedIn icon in the Hero rail and footer.',
    keywords: ['linkedin', 'social', 'url', 'link', 'hero', 'vertical', 'icons', 'profile'],
    relatedKeys: ['githubUrl', 'leetcodeUrl', 'instagramUrl', 'showHeroSocialRail'],
  },
  {
    key: 'leetcodeUrl',
    label: 'LeetCode Profile URL',
    category: 'navigation',
    type: 'url',
    description: 'Destination for LeetCode icon in the Hero rail, navbar, and footer.',
    keywords: ['leetcode', 'social', 'url', 'link', 'hero', 'vertical', 'icons', 'dsa', 'coding'],
    relatedKeys: ['githubUrl', 'linkedinUrl', 'kaggleUrl', 'codechefUrl', 'showHeroSocialRail'],
  },
  {
    key: 'githubUrl',
    label: 'GitHub Profile URL',
    category: 'navigation',
    type: 'url',
    description: 'Destination for GitHub icon in the Hero rail, navbar, and footer.',
    keywords: ['github', 'social', 'url', 'link', 'hero', 'vertical', 'icons', 'git', 'code'],
    relatedKeys: ['leetcodeUrl', 'linkedinUrl', 'kaggleUrl', 'codechefUrl', 'showHeroSocialRail'],
  },
  {
    key: 'instagramUrl',
    label: 'Instagram Profile URL',
    category: 'navigation',
    type: 'url',
    description: 'Destination for Instagram icon in the Hero vertical rail and footer.',
    keywords: ['instagram', 'ig', 'social', 'url', 'link', 'hero', 'vertical', 'icons'],
    relatedKeys: ['linkedinUrl', 'githubUrl', 'leetcodeUrl', 'showHeroSocialRail'],
  },
  {
    key: 'contactEmail',
    label: 'Contact Mail Address',
    category: 'navigation',
    type: 'text',
    description: 'Email address used for the Hero Mail icon, navbar Mail icon, CTA button, and footer.',
    keywords: ['mail', 'email', 'gmail', 'contact', 'hero', 'vertical', 'icons', 'mailto'],
    relatedKeys: ['contactPhone', 'ctaPrimaryLabel', 'showHeroSocialRail'],
  },
  {
    key: 'contactPhone',
    label: 'Contact Phone Number',
    category: 'navigation',
    type: 'text',
    description: 'Phone number used for the Hero Phone icon (tel: link) and footer strip.',
    keywords: ['phone', 'mobile', 'number', 'call', 'tel', 'contact', 'hero', 'vertical', 'icons'],
    relatedKeys: ['contactEmail', 'footerNote', 'showHeroSocialRail'],
  },
  {
    key: 'kaggleUrl',
    label: 'Kaggle Profile URL',
    category: 'navigation',
    type: 'url',
    description: 'Destination for Kaggle link in the footer.',
    keywords: ['kaggle', 'social', 'url', 'link', 'portfolio', 'ml', 'data science'],
    relatedKeys: ['githubUrl', 'leetcodeUrl', 'codechefUrl'],
  },
  {
    key: 'showBottomProgressBar',
    label: 'Show Perimeter Progress Frame',
    category: 'navigation',
    type: 'boolean',
    description:
      'Toggle the full-rectangle progress frame growing from top/bottom midpoints to meet at the left & right midpoints.',
    keywords: ['bottom', 'bar', 'perimeter', 'rectangle', 'progress', 'scrubber', 'scroll'],
    relatedKeys: ['bottomBarColor', 'bottomBarHeightPx', 'accentColor'],
  },
  {
    key: 'bottomBarColor',
    label: 'Perimeter Progress Bar Color',
    category: 'colors',
    type: 'color',
    description:
      'Fill color for the 4-edge perimeter reading progress frame (preset to match your theme accent).',
    keywords: ['bottom', 'bar', 'perimeter', 'progress', 'scrubber', 'color', 'accent', 'theme'],
    relatedKeys: ['showBottomProgressBar', 'bottomBarHeightPx', 'accentColor'],
  },
  {
    key: 'bottomBarHeightPx',
    label: 'Perimeter Progress Bar Thickness (px)',
    category: 'motion',
    type: 'number',
    min: 4,
    max: 24,
    step: 1,
    description:
      'Stroke thickness in pixels of all four edges of the perimeter reading progress bar.',
    keywords: ['bottom', 'bar', 'perimeter', 'height', 'thickness', 'width', 'progress'],
    relatedKeys: ['showBottomProgressBar', 'bottomBarColor'],
  },
  {
    key: 'codechefUrl',
    label: 'CodeChef Profile URL',
    category: 'navigation',
    type: 'url',
    description: 'Destination for CodeChef link in the footer.',
    keywords: ['codechef', 'social', 'url', 'link', 'portfolio', 'competitive'],
    relatedKeys: ['githubUrl', 'leetcodeUrl', 'kaggleUrl'],
  },
  {
    key: 'ctaLine1',
    label: 'Giant CTA Heading — Line 1',
    category: 'cta_footer',
    type: 'text',
    description: 'First line of the giant 14vw call-to-action heading.',
    keywords: ['cta', 'call to action', 'footer', 'heading', 'title', 'hire', 'contact'],
    relatedKeys: ['ctaLine2', 'ctaPrimaryLabel', 'ctaSizeVw'],
  },
  {
    key: 'ctaLine2',
    label: 'Giant CTA Heading — Line 2',
    category: 'cta_footer',
    type: 'text',
    description: 'Second line of the giant call-to-action heading.',
    keywords: ['cta', 'call to action', 'footer', 'heading', 'title', 'build'],
    relatedKeys: ['ctaLine1', 'ctaPrimaryLabel'],
  },
  {
    key: 'ctaPrimaryLabel',
    label: 'Primary CTA Pill Button Text',
    category: 'cta_footer',
    type: 'text',
    description: 'Label for the large light pill button that opens mailto.',
    keywords: ['cta', 'button', 'email', 'pill', 'footer', 'contact'],
    relatedKeys: ['ctaSecondaryLabel', 'ctaLine1', 'ctaButtonBgColor', 'ctaButtonTextColor'],
  },
  {
    key: 'navPillBgColor',
    label: 'Top Center Nav Pill Background',
    category: 'navigation',
    type: 'color',
    description: 'Background color of the floating top-center navigation pill (leave auto to follow theme surface with guaranteed contrast).',
    keywords: ['nav', 'pill', 'top', 'header', 'background', 'contrast', 'color'],
    relatedKeys: ['navPillTextColor', 'navPillActiveBgColor', 'navPillActiveTextColor'],
  },
  {
    key: 'navPillTextColor',
    label: 'Top Center Nav Pill Text Color',
    category: 'navigation',
    type: 'color',
    description: 'Text color inside the top-center nav pill (auto-selects high-contrast ink when blank so text never merges into background).',
    keywords: ['nav', 'pill', 'top', 'text', 'contrast', 'readable', 'merge', 'color'],
    relatedKeys: ['navPillBgColor', 'navPillActiveBgColor', 'navPillActiveTextColor'],
  },
  {
    key: 'navPillActiveBgColor',
    label: 'Top Nav Active Link Background',
    category: 'navigation',
    type: 'color',
    description: 'Background highlight for the currently active section inside the top-center nav pill (blank = theme accent).',
    keywords: ['nav', 'pill', 'active', 'highlight', 'background', 'color'],
    relatedKeys: ['navPillActiveTextColor', 'navPillBgColor'],
  },
  {
    key: 'navPillActiveTextColor',
    label: 'Top Nav Active Link Text Color',
    category: 'navigation',
    type: 'color',
    description: 'Text color for the active link inside the top-center nav pill (blank = auto high-contrast).',
    keywords: ['nav', 'pill', 'active', 'text', 'contrast', 'color'],
    relatedKeys: ['navPillActiveBgColor', 'navPillTextColor'],
  },
  {
    key: 'ctaButtonBgColor',
    label: 'Contact CTA Pill Background ("EMAIL KARTHIKEYA")',
    category: 'cta_footer',
    type: 'color',
    description: 'Background fill of the primary contact button ("EMAIL KARTHIKEYA") in the Contact section (blank = theme surface).',
    keywords: ['cta', 'email', 'karthikeya', 'contact', 'button', 'background', 'color'],
    relatedKeys: ['ctaButtonTextColor', 'ctaPrimaryLabel'],
  },
  {
    key: 'ctaButtonTextColor',
    label: 'Contact CTA Pill Text Color ("EMAIL KARTHIKEYA")',
    category: 'cta_footer',
    type: 'color',
    description: 'Text color inside the "EMAIL KARTHIKEYA" contact button (blank = auto high-contrast so text never blends into background).',
    keywords: ['cta', 'email', 'karthikeya', 'contact', 'text', 'contrast', 'merge', 'color'],
    relatedKeys: ['ctaButtonBgColor', 'ctaPrimaryLabel'],
  },
  {
    key: 'ctaSecondaryLabel',
    label: 'Secondary CTA Pill Button Text',
    category: 'cta_footer',
    type: 'text',
    description: 'Label for the outline pill button linking to Admin Vault.',
    keywords: ['cta', 'button', 'admin', 'vault', 'pill', 'footer'],
    relatedKeys: ['ctaPrimaryLabel'],
  },
  {
    key: 'footerNote',
    label: 'Footer Copyright / Metadata Override',
    category: 'cta_footer',
    type: 'text',
    placeholder: 'Leave blank to auto-use © 2026 Name · Location · Phone · Email',
    description: 'Custom text for the left side of the bottom footer strip.',
    keywords: ['footer', 'copyright', 'email', 'phone', 'location', 'bottom'],
    relatedKeys: ['ctaPrimaryLabel', 'githubUrl'],
  },
  {
    key: 'scrollSpinSeconds',
    label: 'Scroll Ring Spin Duration (seconds)',
    category: 'motion',
    type: 'number',
    min: 4,
    max: 40,
    step: 1,
    description: 'Time in seconds for one 360° rotation of the circular scroll indicator.',
    keywords: ['motion', 'animation', 'spin', 'rotation', 'speed', 'scroll', 'duration'],
    relatedKeys: ['scrollRingText', 'marqueeSpeedSeconds'],
  },
  {
    key: 'marqueeSpeedSeconds',
    label: 'Marquee Loop Duration (seconds)',
    category: 'motion',
    type: 'number',
    min: 10,
    max: 80,
    step: 2,
    description: 'Linear loop duration in seconds for the skewed marquee tracks.',
    keywords: ['motion', 'animation', 'marquee', 'speed', 'ticker', 'duration'],
    relatedKeys: ['marqueeRow1', 'marqueeSkewDeg', 'scrollSpinSeconds'],
  },
  {
    key: 'borderWidthPx',
    label: 'Brutalist Divider Border Width (px)',
    category: 'motion',
    type: 'number',
    min: 1,
    max: 6,
    step: 1,
    description: 'Thickness in pixels for major section rules, buttons, and admin frames.',
    keywords: ['border', 'line', 'divider', 'stroke', 'thickness', 'brutalist', 'px'],
    relatedKeys: ['primaryBg', 'secondaryBg'],
  },
];

const SYNONYM_MAP: Record<string, string[]> = {
  bg: ['background', 'primary', 'secondary', 'color', 'theme'],
  background: ['bg', 'color', 'primary', 'secondary'],
  colour: ['color', 'palette', 'theme'],
  color: ['palette', 'theme', 'maroon', 'alabaster', 'hex'],
  maroon: ['primary', 'oxblood', 'red', 'dark'],
  alabaster: ['secondary', 'cream', 'light'],
  headline: ['title', 'heading', 'hero', 'display'],
  title: ['headline', 'heading', 'hero', 'cta'],
  heading: ['title', 'headline', 'section'],
  header: ['nav', 'navigation', 'hero', 'title'],
  navbar: ['nav', 'navigation', 'pill', 'logo'],
  menu: ['nav', 'navigation', 'pill', 'link'],
  social: ['github', 'leetcode', 'kaggle', 'codechef', 'url', 'link'],
  links: ['url', 'social', 'nav', 'github'],
  font: ['typography', 'typeface', 'archivo', 'space mono', 'inter'],
  text: ['title', 'heading', 'marquee', 'kicker', 'label', 'summary'],
  size: ['vw', 'scale', 'typography', 'border'],
  speed: ['duration', 'motion', 'animation', 'spin', 'marquee'],
  animation: ['motion', 'spin', 'marquee', 'skew'],
  experience: ['internship', 'forestry', 'srmap'],
  work: ['systems', 'internship', 'projects'],
  button: ['cta', 'pill'],
  bottom: ['footer', 'cta'],
};

export interface RankedCustomizerField {
  field: CustomizerFieldMeta;
  score: number;
  matchBadge: string | null;
}

export function searchCustomizableFields(
  query: string,
  category: CustomizerCategory,
  currentValues: SiteCustomization
): RankedCustomizerField[] {
  const baseList =
    category === 'all'
      ? CUSTOMIZER_CATALOG
      : CUSTOMIZER_CATALOG.filter((f) => f.category === category);

  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return baseList.map((field) => ({
      field,
      score: 0,
      matchBadge: null,
    }));
  }

  const rawTokens = trimmed.split(/[\s,+/]+/).filter(Boolean);
  const expandedTokens = new Set<string>(rawTokens);
  for (const token of rawTokens) {
    const syns = SYNONYM_MAP[token];
    if (syns) {
      for (const s of syns) expandedTokens.add(s);
    }
  }

  const directScores = new Map<keyof SiteCustomization, number>();

  for (const field of CUSTOMIZER_CATALOG) {
    const labelLower = field.label.toLowerCase();
    const keyLower = field.key.toLowerCase();
    const descLower = field.description.toLowerCase();
    const catLower = field.category.toLowerCase();
    const valLower = String(currentValues[field.key] ?? '').toLowerCase();
    const keywordsLower = field.keywords.map((k) => k.toLowerCase());

    let score = 0;

    // Direct query phrase boost
    if (labelLower === trimmed || keyLower === trimmed) {
      score += 120;
    } else if (labelLower.includes(trimmed)) {
      score += 65;
    }

    // Score primary user tokens heavily
    for (const token of rawTokens) {
      if (labelLower === token || keyLower === token) score += 90;
      else if (new RegExp(`\\b${escapeRegExp(token)}`).test(labelLower)) score += 55;
      else if (labelLower.includes(token) || keyLower.includes(token)) score += 38;

      if (keywordsLower.some((kw) => kw === token)) score += 45;
      else if (keywordsLower.some((kw) => kw.includes(token))) score += 26;

      if (catLower.includes(token)) score += 22;
      if (descLower.includes(token)) score += 16;
      if (valLower.includes(token)) score += 14;
    }

    // Score semantic/synonym tokens with word-boundary matching to avoid false substring hits (e.g. "red" in "credentials")
    for (const token of expandedTokens) {
      if (rawTokens.includes(token)) continue;
      const wordRe = new RegExp(`\\b${escapeRegExp(token)}\\b`);
      if (wordRe.test(labelLower)) score += 18;
      if (keywordsLower.some((kw) => kw === token || wordRe.test(kw))) score += 14;
      if (wordRe.test(descLower)) score += 8;
    }

    if (score > 0) {
      directScores.set(field.key, score);
    }
  }

  // Propagate relevancy to relatedKeys ("parts in the likes of it")
  const finalScores = new Map<keyof SiteCustomization, number>(directScores);
  for (const field of CUSTOMIZER_CATALOG) {
    const parentScore = directScores.get(field.key) || 0;
    if (parentScore >= 40 && field.relatedKeys) {
      for (const relKey of field.relatedKeys) {
        const current = finalScores.get(relKey) || 0;
        const boost = Math.round(parentScore * 0.35);
        if (current < boost) {
          finalScores.set(relKey, boost);
        }
      }
    }
  }

  const ranked: RankedCustomizerField[] = [];
  for (const field of baseList) {
    const score = finalScores.get(field.key) || 0;
    if (score <= 0) continue;
    const isDirect = (directScores.get(field.key) || 0) > 0;
    const matchBadge =
      score >= 80
        ? 'EXACT MATCH'
        : isDirect
          ? 'HIGH RELEVANCY'
          : 'RELATED ELEMENT';
    ranked.push({ field, score, matchBadge });
  }

  ranked.sort((a, b) => b.score - a.score);
  return ranked;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hexToRgbTriplet(hex: string): string {
  const clean = /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : '#380B12';
  const r = Number.parseInt(clean.slice(1, 3), 16);
  const g = Number.parseInt(clean.slice(3, 5), 16);
  const b = Number.parseInt(clean.slice(5, 7), 16);
  return `${r}, ${g}, ${b}`;
}

function relativeLuminance(hex: string): number {
  const clean = /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : '#380B12';
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLin(Number.parseInt(clean.slice(1, 3), 16));
  const g = toLin(Number.parseInt(clean.slice(3, 5), 16));
  const b = toLin(Number.parseInt(clean.slice(5, 7), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getHexContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

export function pickReadableContrastColor(
  bgHex: string,
  preferredHex?: string,
  fallbackAltHex?: string
): string {
  const candidates = [preferredHex, fallbackAltHex, '#120608', '#FFFFFF'].filter(
    (c): c is string => Boolean(c && /^#[0-9A-Fa-f]{6}$/.test(c))
  );
  // Prefer user's theme color if it already achieves WCAG AA (>= 4.5)
  if (preferredHex && /^#[0-9A-Fa-f]{6}$/.test(preferredHex)) {
    if (getHexContrastRatio(bgHex, preferredHex) >= 4.5) {
      return preferredHex;
    }
  }
  let best = candidates[0] || '#120608';
  let bestRatio = -1;
  for (const cand of candidates) {
    const ratio = getHexContrastRatio(bgHex, cand);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = cand;
    }
  }
  return best;
}

export function resolveV1ContrastPalette(config: SiteCustomization) {
  const navPillBg =
    config.navPillBgColor && /^#[0-9A-Fa-f]{6}$/.test(config.navPillBgColor)
      ? config.navPillBgColor
      : config.secondaryBg;
  const navPillText =
    config.navPillTextColor && /^#[0-9A-Fa-f]{6}$/.test(config.navPillTextColor)
      ? config.navPillTextColor
      : pickReadableContrastColor(navPillBg, config.primaryBg);

  const navActiveBg =
    config.navPillActiveBgColor && /^#[0-9A-Fa-f]{6}$/.test(config.navPillActiveBgColor)
      ? config.navPillActiveBgColor
      : config.accentColor || '#D96B43';
  const navActiveText =
    config.navPillActiveTextColor && /^#[0-9A-Fa-f]{6}$/.test(config.navPillActiveTextColor)
      ? config.navPillActiveTextColor
      : pickReadableContrastColor(navActiveBg, config.secondaryBg, config.primaryBg);

  const ctaBtnBg =
    config.ctaButtonBgColor && /^#[0-9A-Fa-f]{6}$/.test(config.ctaButtonBgColor)
      ? config.ctaButtonBgColor
      : config.secondaryBg;
  const ctaBtnText =
    config.ctaButtonTextColor && /^#[0-9A-Fa-f]{6}$/.test(config.ctaButtonTextColor)
      ? config.ctaButtonTextColor
      : pickReadableContrastColor(ctaBtnBg, config.primaryBg);

  return {
    navPillBg,
    navPillText,
    navActiveBg,
    navActiveText,
    ctaBtnBg,
    ctaBtnText,
  };
}

export function getV1CustomizationCssVars(
  config: SiteCustomization,
  previewViewportWidthPx?: number
): Record<string, string> {
  const primaryRgb = hexToRgbTriplet(config.primaryBg);
  const secondaryRgb = hexToRgbTriplet(config.secondaryBg);
  const accentHex = config.accentColor || '#D96B43';
  const accent2Hex = config.accentSecondary || '#8E3B46';
  const accentRgb = hexToRgbTriplet(accentHex);
  const accent2Rgb = hexToRgbTriplet(accent2Hex);
  const haloHex =
    config.heroHaloColor && /^#[0-9A-Fa-f]{6}$/.test(config.heroHaloColor)
      ? config.heroHaloColor
      : accentHex;
  const haloRgb = hexToRgbTriplet(haloHex);
  const haloIntensity =
    config.enableHeroHalo === true
      ? Math.max(0, Math.min(2, Number(config.heroHaloIntensity ?? 1)))
      : 0;

  const resolvedContrast = resolveV1ContrastPalette(config);
  const navBgRgb = hexToRgbTriplet(resolvedContrast.navPillBg);

  const fontStack = (name: string) => {
    switch (name) {
      case 'Archivo Black':
        return `'Archivo Black', Impact, sans-serif`;
      case 'Plus Jakarta Sans':
        return `'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif`;
      case 'Instrument Serif':
        return `'Instrument Serif', Georgia, serif`;
      case 'Cormorant Garamond':
        return `'Cormorant Garamond', Georgia, serif`;
      case 'Space Mono':
        return `'Space Mono', ui-monospace, SFMono-Regular, monospace`;
      case 'JetBrains Mono':
        return `'JetBrains Mono', ui-monospace, Menlo, monospace`;
      case 'IBM Plex Mono':
        return `'IBM Plex Mono', ui-monospace, Menlo, monospace`;
      default:
        return `'Inter', system-ui, -apple-system, sans-serif`;
    }
  };

  const vwUnit = (vwVal: number) =>
    previewViewportWidthPx && previewViewportWidthPx > 0
      ? `${((previewViewportWidthPx * vwVal) / 100).toFixed(2)}px`
      : `${vwVal}vw`;

  const bottomBarHex =
    config.bottomBarColor && /^#[0-9A-Fa-f]{6}$/.test(config.bottomBarColor)
      ? config.bottomBarColor
      : accentHex;
  const bottomBarRgb = hexToRgbTriplet(bottomBarHex);
  const barHeight = Math.max(4, Math.min(24, Number(config.bottomBarHeightPx ?? 10)));

  return {
    '--maroon': config.primaryBg,
    '--alabaster': config.secondaryBg,
    '--accent': accentHex,
    '--accent-2': accent2Hex,
    '--accent-20': `rgba(${accentRgb}, 0.2)`,
    '--accent-45': `rgba(${accentRgb}, 0.45)`,
    '--accent-2-20': `rgba(${accent2Rgb}, 0.2)`,
    '--hero-halo-color': haloHex,
    '--hero-halo-soft': `rgba(${haloRgb}, ${Math.min(0.95, 0.26 * haloIntensity).toFixed(3)})`,
    '--hero-halo-mid': `rgba(${haloRgb}, ${Math.min(0.98, 0.56 * haloIntensity).toFixed(3)})`,
    '--hero-halo-strong': `rgba(${haloRgb}, ${Math.min(1, 0.9 * haloIntensity).toFixed(3)})`,
    '--maroon-70': `rgba(${primaryRgb}, 0.7)`,
    '--maroon-85': `rgba(${primaryRgb}, 0.84)`,
    '--maroon-20': `rgba(${primaryRgb}, 0.2)`,
    '--maroon-05': `rgba(${primaryRgb}, 0.05)`,
    '--alabaster-70': `rgba(${secondaryRgb}, 0.7)`,
    '--alabaster-85': `rgba(${secondaryRgb}, 0.86)`,
    '--alabaster-20': `rgba(${secondaryRgb}, 0.2)`,
    '--alabaster-05': `rgba(${secondaryRgb}, 0.05)`,
    '--nav-pill-bg': resolvedContrast.navPillBg,
    '--nav-pill-bg-90': `rgba(${navBgRgb}, 0.92)`,
    '--nav-pill-text': resolvedContrast.navPillText,
    '--nav-pill-active-bg': resolvedContrast.navActiveBg,
    '--nav-pill-active-text': resolvedContrast.navActiveText,
    '--cta-btn-bg': resolvedContrast.ctaBtnBg,
    '--cta-btn-text': resolvedContrast.ctaBtnText,
    '--cta-outline-text': pickReadableContrastColor(config.primaryBg, config.secondaryBg),
    '--font-display': fontStack(config.displayFont),
    '--font-mono': fontStack(config.monoFont),
    '--font-body': fontStack(config.bodyFont),
    '--hero-size-vw': vwUnit(config.heroSizeVw),
    '--marquee-size-vw': vwUnit(config.marqueeSizeVw),
    '--cta-size-vw': vwUnit(config.ctaSizeVw),
    '--marquee-skew': `${config.marqueeSkewDeg}deg`,
    '--scroll-spin-dur': `${config.scrollSpinSeconds}s`,
    '--marquee-dur': `${config.marqueeSpeedSeconds}s`,
    '--marquee-rev-dur': `${Math.round(config.marqueeSpeedSeconds * 1.2)}s`,
    '--border-w': `${config.borderWidthPx}px`,
    '--bottom-bar-color': bottomBarHex,
    '--bottom-bar-glow': `rgba(${bottomBarRgb}, 0.55)`,
    '--bottom-bar-height': `${barHeight}px`,
  };
}

export function applyCustomizationToRoot(config: SiteCustomization): void {
  const root = document.documentElement;
  const vars = getV1CustomizationCssVars(config);
  for (const [prop, val] of Object.entries(vars)) {
    root.style.setProperty(prop, val);
  }
}
