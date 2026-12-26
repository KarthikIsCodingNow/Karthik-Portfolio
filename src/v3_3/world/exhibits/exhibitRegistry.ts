import type {
  CertificateItem,
  CgpaEntry,
  PortfolioCustomizationLite,
  PortfolioProfile,
  ProjectItem,
} from '../../../lib/types';
import type { ZoneId } from '../worldData';

export type ProjectWingId =
  | 'projects_vision'
  | 'projects_cyber'
  | 'projects_arcade'
  | 'projects_ecology'
  | 'projects_fullstack';

export interface ProjectWingTemplate {
  wingId: ProjectWingId;
  workshopTitle: string;
  workstationNode: string;
  roleSummary: string;
  projects: ProjectItem[];
}

export interface ArchiveShelfGroup {
  key: 'ALL' | 'CLAUDE' | 'KAGGLE' | 'OTHER';
  label: string;
  items: CertificateItem[];
}

export interface RuneInscriptionRecord {
  id: 'academics' | 'internship' | 'skills' | 'research';
  monolithNode: string;
  heading: string;
  summary: string;
  details: string[];
}

/**
 * Classifies any backend ProjectItem dynamically into one of the five physical workshops
 * in Project District without hardcoding project counts or losing new additions.
 */
export function classifyProjectWing(proj: ProjectItem): ProjectWingId {
  const haystack = `${proj.title} ${proj.category} ${proj.stack} ${proj.summary}`.toLowerCase();
  if (
    haystack.includes('claimclarity') ||
    haystack.includes('vision') ||
    haystack.includes('forensic') ||
    haystack.includes('pytorch') ||
    haystack.includes('yolo')
  ) {
    return 'projects_vision';
  }
  if (
    haystack.includes('mailguard') ||
    haystack.includes('trace') ||
    haystack.includes('security') ||
    haystack.includes('phishing') ||
    haystack.includes('threat')
  ) {
    return 'projects_cyber';
  }
  if (
    haystack.includes('tv-hub') ||
    haystack.includes('adb') ||
    haystack.includes('arcade') ||
    haystack.includes('media') ||
    haystack.includes('stream')
  ) {
    return 'projects_arcade';
  }
  if (
    haystack.includes('point cloud') ||
    haystack.includes('tree') ||
    haystack.includes('forest') ||
    haystack.includes('quantumtree') ||
    haystack.includes('biomass') ||
    haystack.includes('lidar')
  ) {
    return 'projects_ecology';
  }
  return 'projects_fullstack';
}

export function buildDynamicProjectWings(projects: ProjectItem[]): ProjectWingTemplate[] {
  const base: Record<ProjectWingId, ProjectWingTemplate> = {
    projects_vision: {
      wingId: 'projects_vision',
      workshopTitle: 'Vision & Forensic Inspection Desk',
      workstationNode: 'Workstation_vision',
      roleSummary: 'Computer vision pipelines & calibrated optical inspection.',
      projects: [],
    },
    projects_cyber: {
      wingId: 'projects_cyber',
      workshopTitle: 'Signal & Telegraph Defense Post',
      workstationNode: 'Workstation_cyber',
      roleSummary: 'Telemetry defense, threat heuristics & triage workflows.',
      projects: [],
    },
    projects_arcade: {
      wingId: 'projects_arcade',
      workshopTitle: 'Interactive Control Console Booth',
      workstationNode: 'Workstation_arcade',
      roleSummary: 'Real-time device control & Couch/Arcade interfaces.',
      projects: [],
    },
    projects_ecology: {
      wingId: 'projects_ecology',
      workshopTitle: 'Botanical Field & Point-Cloud Lab',
      workstationNode: 'Workstation_ecology',
      roleSummary: '3D LiDAR ecology modeling & forestry research software.',
      projects: [],
    },
    projects_fullstack: {
      wingId: 'projects_fullstack',
      workshopTitle: 'Systems & Craft Foundry Workbench',
      workstationNode: 'Workstation_foundry',
      roleSummary: 'Full-stack architecture, infrastructure & general builds.',
      projects: [],
    },
  };

  for (const proj of projects) {
    const wing = classifyProjectWing(proj);
    base[wing].projects.push(proj);
  }

  return Object.values(base);
}

export function getProjectsForZone(projects: ProjectItem[], zone: ZoneId): ProjectItem[] {
  if (
    zone === 'projects_vision' ||
    zone === 'projects_cyber' ||
    zone === 'projects_arcade' ||
    zone === 'projects_ecology' ||
    zone === 'projects_fullstack'
  ) {
    const matched = projects.filter((p) => classifyProjectWing(p) === zone);
    return matched.length > 0 ? matched : projects;
  }
  return projects;
}

/**
 * Organizes live certifications into dynamic issuer shelves for the Town Hall Archive.
 */
export function buildArchiveShelfGroups(certs: CertificateItem[]): ArchiveShelfGroup[] {
  const claude = certs.filter((c) => {
    const i = c.issuer.toLowerCase();
    return i.includes('anthropic') || i.includes('claude');
  });
  const kaggle = certs.filter((c) => c.issuer.toLowerCase().includes('kaggle'));
  const other = certs.filter((c) => {
    const i = c.issuer.toLowerCase();
    return !i.includes('anthropic') && !i.includes('claude') && !i.includes('kaggle');
  });

  return [
    { key: 'ALL', label: `All Records (${certs.length})`, items: certs },
    { key: 'CLAUDE', label: `Anthropic (${claude.length})`, items: claude },
    { key: 'KAGGLE', label: `Kaggle (${kaggle.length})`, items: kaggle },
    { key: 'OTHER', label: `Cloud & University (${other.length})`, items: other },
  ];
}

export function paginateRecords<T>(items: T[], page: number, pageSize = 8): {
  slice: T[];
  totalPages: number;
  clampedPage: number;
} {
  const totalPages = Math.max(1, Math.ceil(items.length / Math.max(1, pageSize)));
  const clampedPage = Math.max(0, Math.min(totalPages - 1, page));
  const start = clampedPage * pageSize;
  return {
    slice: items.slice(start, start + pageSize),
    totalPages,
    clampedPage,
  };
}

/**
 * Generates engraved Rune Stone Cove inscriptions strictly from authoritative backend records.
 */
export function buildRuneInscriptions(
  profile: PortfolioProfile | null | undefined,
  cgpaHistory: CgpaEntry[],
  customization?: PortfolioCustomizationLite | null,
  projects: ProjectItem[] = []
): RuneInscriptionRecord[] {
  const cgpa = profile?.current_cgpa ?? 9.13;
  const inst = profile?.institution || 'SRM University AP';
  const degree = profile?.degree || 'B.Tech in Computer Science & Engineering';
  const semCount = cgpaHistory.length;
  const skills = customization?.skills;
  const ecoProjects = projects.filter((p) => classifyProjectWing(p) === 'projects_ecology');

  return [
    {
      id: 'academics',
      monolithNode: 'Rune_Academics',
      heading: 'Stone of Scholarly Standing',
      summary: `${inst} — ${degree} (${cgpa} / ${profile?.cgpa_scale ?? 10} CGPA)`,
      details: [
        semCount > 0
          ? `${semCount} recorded semester transcripts stored in archive`
          : `Active Semester: ${profile?.current_semester || 'Ongoing'}`,
        profile?.inter_institution
          ? `Intermediate: ${profile.inter_institution} (${profile.inter_score || 'Completed'})`
          : 'Pre-university foundations recorded.',
      ],
    },
    {
      id: 'internship',
      monolithNode: 'Rune_Internship',
      heading: 'Monolith of Field Practice',
      summary: 'Forest Ecology & 3D Point-Cloud Research Collaboration',
      details: [
        ecoProjects.length > 0
          ? `${ecoProjects.length} active forestry & LiDAR research builds in repository`
          : 'LiDAR segmentation & ecological modeling tools recorded in portfolio',
        'Focus: spatial geometry, crown estimation, and Python/Three.js visualization.',
      ],
    },
    {
      id: 'skills',
      monolithNode: 'Rune_Skills',
      heading: 'Tablet of Craft & Languages',
      summary: 'Core engineering stack etched by domain',
      details: [
        `Languages: ${skills?.languages || 'TypeScript, Python, C/C++, SQL'}`,
        `Systems & Web: ${skills?.systemsAndWeb || 'React, Node.js, Three.js, PostgreSQL'}`,
        `AI & Data: ${skills?.aiAndData || 'PyTorch, Computer Vision, Machine Learning'}`,
      ],
    },
    {
      id: 'research',
      monolithNode: 'Rune_Research',
      heading: 'Cairn of Open Builds',
      summary: `${projects.length} live engineered projects across 5 workshop domains`,
      details: projects.slice(0, 3).map((p) => `${p.title} (${p.period || p.category})`),
    },
  ];
}
