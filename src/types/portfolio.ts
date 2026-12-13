export interface PortfolioProfile {
  full_name: string;
  email: string;
  phone: string;
  location: string;
  degree: string;
  institution: string;
  graduation_year: string;
  current_cgpa: number | null;
  cgpa_scale: number;
  current_semester: string;
  availability_status: string;
  objective: string;
  inter_institution?: string;
  inter_board?: string;
  inter_stream?: string;
  inter_score?: string;
  inter_year?: string;
  school_institution?: string;
  school_board?: string;
  school_score?: string;
  school_year?: string;
  updated_at?: string;
}

export interface CgpaEntry {
  id: number;
  semester_label: string;
  sgpa: number;
  cgpa: number;
  credits: number | null;
  recorded_date: string;
  notes: string;
}

export interface CertificateItem {
  id: number;
  title: string;
  kind: 'certificate' | 'badge';
  issuer: string;
  issued_date: string;
  credential_id: string;
  credential_url: string;
  description: string;
  skills: string;
  file_name: string | null;
  file_mime: string | null;
  file_size: number | null;
  logo_name?: string | null;
  logo_mime?: string | null;
  logo_size?: number | null;
}

export interface ProjectItem {
  id: number;
  title: string;
  period: string;
  category: string;
  summary: string;
  stack: string;
  metric: string;
  repo_url: string;
  image_name?: string | null;
  image_mime?: string | null;
  image_size?: number | null;
}

export interface AuditLogItem {
  id: number;
  action: string;
  resource_type: string;
  resource_id: string | null;
  prev_hash?: string | null;
  entry_hash?: string | null;
  created_at: string;
}

export interface ResumeSnapshotItem {
  id: number;
  version_label: string;
  created_date_label: string;
  latex_source: string;
  summary_json: string;
  is_public?: number;
  created_at: string;
}

export interface SiteCustomization {
  primaryBg: string;
  secondaryBg: string;
  accentColor: string;
  accentSecondary: string;
  navPillBgColor?: string;
  navPillTextColor?: string;
  navPillActiveBgColor?: string;
  navPillActiveTextColor?: string;
  ctaButtonBgColor?: string;
  ctaButtonTextColor?: string;
  displayFont: 'Archivo Black' | 'Space Mono' | 'Inter';
  monoFont: 'Space Mono' | 'Inter';
  bodyFont: 'Inter' | 'Space Mono';
  heroSizeVw: number;
  marqueeSizeVw: number;
  ctaSizeVw: number;
  navLogoText: string;
  navLinkSystems: string;
  navLinkCredentials: string;
  navLinkBenchmarks: string;
  navLinkContact: string;
  githubUrl: string;
  leetcodeUrl: string;
  linkedinUrl: string;
  instagramUrl: string;
  kaggleUrl: string;
  codechefUrl: string;
  contactEmail: string;
  contactPhone: string;
  showHeroSocialRail: boolean;
  heroKicker: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  heroTextAlign?: 'left' | 'center' | 'right';
  heroRevealText?: string;
  heroLocationLabel: string;
  heroRightSub: string;
  scrollRingText: string;
  heroPortraitUrl: string;
  heroPortraitHaloUrl?: string;
  heroPortraitHaloHash?: string;
  heroPortraitScale: number;
  dockedPortraitOffsetX?: number;
  dockedPortraitOffsetY?: number;
  dockedPortraitScale?: number;
  enableHeroHalo?: boolean;
  heroHaloColor?: string;
  heroHaloIntensity?: number;
  heroTitleSpriteUrl?: string;
  heroTitleSpriteHash?: string;
  heroBannerUrl: string;
  resumePdfUrl: string;
  marqueeRow1: string;
  marqueeRow2: string;
  marqueeSkewDeg: number;
  systemsKicker: string;
  systemsHeading: string;
  internshipIndex: string;
  internshipTitle: string;
  internshipMeta: string;
  internshipSummary: string;
  internshipTags: string;
  credentialsKicker: string;
  credentialsHeading: string;
  benchmarksKicker: string;
  benchmarksHeading: string;
  benchmarksSub: string;
  ctaLine1: string;
  ctaLine2: string;
  ctaPrimaryLabel: string;
  ctaSecondaryLabel: string;
  footerNote: string;
  scrollSpinSeconds: number;
  marqueeSpeedSeconds: number;
  borderWidthPx: number;
  showBottomProgressBar?: boolean;
  bottomBarColor?: string;
  bottomBarHeightPx?: number;
}

export interface PublicPortfolioData {
  activeVersion?: 'v1' | 'v2';
  profile: PortfolioProfile;
  cgpaHistory: CgpaEntry[];
  certificates: CertificateItem[];
  projects: ProjectItem[];
  customization: SiteCustomization;
  customizationV2?: unknown;
  publicResume?: ResumeSnapshotItem | null;
}
