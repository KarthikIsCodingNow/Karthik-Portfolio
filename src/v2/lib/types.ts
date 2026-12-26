import type { SiteCustomizationConfig } from '../shared/customization';
import type { ResumeSummaryJson } from '../../../server/utils/resumeLatex';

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
  published?: number;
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
  published?: number;
  featured?: number;
  sort_order: number;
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
  published?: number;
  featured?: number;
  sort_order: number;
  created_at: string;
}

export interface ExperienceItem {
  id: number;
  role: string;
  organization: string;
  period: string;
  location: string;
  summary: string;
  tags: string;
  published?: number;
  featured?: number;
  sort_order: number;
  created_at?: string;
}

export interface SkillEntryItem {
  id: number;
  name: string;
  category: 'languages' | 'systems' | 'ai' | 'other';
  proficiency: string;
  summary: string;
  published?: number;
  featured?: number;
  sort_order: number;
}

export interface AchievementItem {
  id: number;
  title: string;
  issuer: string;
  achieved_date: string;
  summary: string;
  metric: string;
  published?: number;
  featured?: number;
  sort_order: number;
}

export interface IslandSectionItem {
  id: number;
  island_key: 'profile' | 'projects' | 'certifications' | 'education' | 'skills' | 'resume';
  island_number: number;
  title: string;
  subtitle: string;
  overview_summary: string;
  detail_notes: string;
  plate_label: string;
  published?: number;
  display_order: number;
  updated_at?: string;
}

export interface PublicResumePayload {
  id: number;
  version_label: string;
  created_date_label: string;
  summary_json: ResumeSummaryJson;
  created_at: string;
}

export interface PortfolioDataResponse {
  activeVersion?: 'v1' | 'v2' | 'v3';
  profile: PortfolioProfile | null;
  cgpaHistory: CgpaEntry[];
  certificates: CertificateItem[];
  projects: ProjectItem[];
  experiences?: ExperienceItem[];
  skills?: SkillEntryItem[];
  achievements?: AchievementItem[];
  islandSections?: IslandSectionItem[];
  customization: SiteCustomizationConfig;
  customizationV2?: SiteCustomizationConfig;
  publicResume: PublicResumePayload | null;
}

export interface AuditLogEntry {
  id: number;
  user_id: number | null;
  action: string;
  resource_type: string;
  resource_id: string;
  before_json: string | null;
  after_json: string | null;
  prev_hash: string;
  entry_hash: string;
  created_at: string;
}

export interface AuditChainStatus {
  valid: boolean;
  checkedEntries: number;
  brokenAtId?: number;
}

export interface ResumeSnapshotItem {
  id: number;
  version_label: string;
  created_date_label: string;
  latex_source: string;
  summary: ResumeSummaryJson;
  is_public: boolean;
  created_at: string;
}

export interface AdminOverviewResponse {
  activeVersion?: 'v1' | 'v2' | 'v3';
  profile: PortfolioProfile | null;
  cgpaHistory: CgpaEntry[];
  certificates: CertificateItem[];
  projects: ProjectItem[];
  experiences?: ExperienceItem[];
  skills?: SkillEntryItem[];
  achievements?: AchievementItem[];
  islandSections?: IslandSectionItem[];
  auditLogs: AuditLogEntry[];
  customization: SiteCustomizationConfig;
  customizationV2?: SiteCustomizationConfig;
  auditChainStatus: AuditChainStatus;
  mfaEnabled: boolean;
}
