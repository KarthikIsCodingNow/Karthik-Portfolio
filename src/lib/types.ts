export interface PortfolioProfile {
  id: number;
  owner_id: number;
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
  inter_institution: string;
  inter_board: string;
  inter_stream: string;
  inter_score: string;
  inter_year: string;
  school_institution: string;
  school_board: string;
  school_score: string;
  school_year: string;
  updated_at: string;
}

export interface CgpaEntry {
  id: number;
  owner_id: number;
  semester_label: string;
  sgpa: number;
  cgpa: number;
  credits: number | null;
  recorded_date: string;
  notes: string;
  sort_order: number;
  created_at: string;
}

export interface CertificateItem {
  id: number;
  owner_id: number;
  title: string;
  kind: 'certificate' | 'badge';
  issuer: string;
  issued_date: string;
  credential_id: string;
  credential_url: string;
  description: string;
  skills: string;
  file_name: string;
  file_mime: string;
  file_size: number;
  logo_name: string;
  logo_mime: string;
  logo_size: number;
  sort_order: number;
  published?: number;
  featured?: number;
  created_at: string;
}

export interface ProjectItem {
  id: number;
  owner_id: number;
  title: string;
  period: string;
  category: string;
  summary: string;
  stack: string;
  metric: string;
  repo_url: string;
  image_name: string;
  image_mime: string;
  image_size: number;
  sort_order: number;
  published?: number;
  featured?: number;
  created_at: string;
}

export interface ExperienceItem {
  id: number;
  role: string;
  organization: string;
  period: string;
  location: string;
  summary: string;
  details: string;
  tags: string;
  sort_order: number;
  published: number;
  featured: number;
}

export interface SkillEntryItem {
  id: number;
  category: string;
  name: string;
  proficiency: string;
  sort_order: number;
  published: number;
  featured: number;
}

export interface AchievementItem {
  id: number;
  title: string;
  issuer: string;
  period: string;
  summary: string;
  link_url: string;
  sort_order: number;
  published: number;
  featured: number;
}

export interface IslandSectionMeta {
  id: number;
  island_key: string;
  island_number: number;
  title: string;
  subtitle: string;
  overview_summary: string;
  display_order: number;
  published: number;
}

export interface PortfolioCustomizationLite {
  assets?: {
    tubLogoUrl?: string;
    portraitUrl?: string;
    experienceImageUrl?: string;
    srmLogoUrl?: string;
    interLogoUrl?: string;
    schoolLogoUrl?: string;
    skillLogos?: string[];
    v3SkinUrl?: string;
    v3Backgrounds?: {
      spring?: string;
      rainy?: string;
      fall?: string;
      snow?: string;
      summer?: string;
      night?: string;
    };
  };
  layout?: {
    enableWeatherEffects?: boolean;
    weatherMode?: 'cherry-blossom' | 'rain' | 'fall' | 'snow' | 'fireflies';
    weatherIntensity?: number;
    loaderNumberPosition?: 'center' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
    loaderNumberFont?: 'helvetica' | 'space-mono' | 'jetbrains-mono' | 'archivo-black' | 'instrument-serif' | 'plus-jakarta';
    v3SkinOverlay?: {
      hat?: boolean;
      jacket?: boolean;
      sleeves?: boolean;
      pants?: boolean;
    };
    v3SlideOrder?: string[];
    v3IslandSlideMap?: Record<string, string>;
    [key: string]: unknown;
  };
  links?: {
    githubUrl?: string;
    linkedinUrl?: string;
    instagramUrl?: string;
    leetcodeUrl?: string;
    kaggleUrl?: string;
  };
  skills?: {
    languages?: string;
    systemsAndWeb?: string;
    aiAndData?: string;
    competitiveProgramming?: string;
  };
  copy?: Record<string, string>;
}

export interface PortfolioDataResponse {
  activeVersion?: string;
  profile: PortfolioProfile | null;
  cgpaHistory: CgpaEntry[];
  certificates: CertificateItem[];
  projects: ProjectItem[];
  experiences?: ExperienceItem[];
  skills?: SkillEntryItem[];
  achievements?: AchievementItem[];
  islandSections?: IslandSectionMeta[];
  customization?: PortfolioCustomizationLite;
  customizationV2?: PortfolioCustomizationLite;
}
