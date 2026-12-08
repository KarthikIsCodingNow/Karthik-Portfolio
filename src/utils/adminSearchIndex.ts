import { CUSTOMIZER_CATALOG } from './customizerCatalog';
import { CertificateItem, ProjectItem } from '../types/portfolio';

export interface AdminSearchSuggestion {
  id: string;
  title: string;
  breadcrumb: string;
  description: string;
  targetRoute: string;
  categoryTag: string;
  score: number;
}

interface StaticSearchEntry {
  id: string;
  title: string;
  breadcrumb: string;
  description: string;
  targetRoute: string;
  categoryTag: string;
  keywords: string[];
}

const STATIC_ADMIN_INDEX: StaticSearchEntry[] = [
  {
    id: 'sec-education',
    title: 'Education Overview (B.Tech, Inter, School)',
    breadcrumb: 'ADMIN › EDUCATION',
    description: 'Choose between B.Tech CSE (SRMAP), Senior Secondary (XII), or Secondary (X).',
    targetRoute: '/admin/education',
    categoryTag: 'EDUCATION',
    keywords: ['education', 'academics', 'degree', 'college', 'school', 'cgpa', 'marks', 'grades'],
  },
  {
    id: 'sec-btech',
    title: 'B.Tech CSE — SRM University AP (CGPA & Semesters)',
    breadcrumb: 'ADMIN › EDUCATION › B.TECH CSE',
    description: 'Update current cumulative CGPA, semester standing, SGPA records, and availability.',
    targetRoute: '/admin/education/btech',
    categoryTag: 'B.TECH / CGPA',
    keywords: [
      'btech',
      'b.tech',
      'cse',
      'srm',
      'srmap',
      'srm ap',
      'cgpa',
      'sgpa',
      'gpa',
      'semester',
      'credits',
      'university',
      'college',
      'degree',
      'availability',
      'objective',
    ],
  },
  {
    id: 'sec-inter',
    title: 'Senior Secondary (Inter / Class XII) — BIEAP',
    breadcrumb: 'ADMIN › EDUCATION › INTER (XII)',
    description: 'Update Class XII junior college, stream, percentage score, and passing year.',
    targetRoute: '/admin/education/inter',
    categoryTag: 'INTER (XII)',
    keywords: ['inter', 'intermediate', 'xii', '12th', 'bieap', 'sr junior college', '94.90', 'science'],
  },
  {
    id: 'sec-school',
    title: 'Secondary School (Class X) — BSEAP',
    breadcrumb: 'ADMIN › EDUCATION › SCHOOL (X)',
    description: 'Update Class X school name, board, percentage score, and passing year.',
    targetRoute: '/admin/education/school',
    categoryTag: 'SCHOOL (X)',
    keywords: ['school', '10th', 'x', 'bseap', 'nri', 'indian springs', '95.83', 'ssc'],
  },
  {
    id: 'sec-certifications',
    title: 'Certifications & Digital Badges (Add / Upload PDF or Image)',
    breadcrumb: 'ADMIN › CERTIFICATIONS',
    description: 'Publish new certificates or badges, attach PDF/PNG/JPG files, and verify credential links.',
    targetRoute: '/admin/certifications',
    categoryTag: 'CERTIFICATIONS',
    keywords: [
      'certifications',
      'certificates',
      'certificate',
      'badges',
      'badge',
      'credential',
      'upload',
      'pdf',
      'ibm',
      'coursera',
      'edureka',
      'mongodb',
    ],
  },
  {
    id: 'sec-projects',
    title: 'Projects Ledger (Add / Manage Portfolio Projects)',
    breadcrumb: 'ADMIN › PROJECTS',
    description: 'Add new engineering projects, tech stack tags, metrics, and GitHub repository links.',
    targetRoute: '/admin/projects',
    categoryTag: 'PROJECTS',
    keywords: ['projects', 'project', 'builds', 'portfolio', 'github', 'repo', 'stack', 'summary'],
  },
  {
    id: 'sec-customizer',
    title: 'Frontend Aesthetics & Text Studio',
    breadcrumb: 'ADMIN › APPEARANCE & TEXT',
    description: 'Customize website theme presets, colors, fonts, hero titles, marquee, and social links.',
    targetRoute: '/admin/customizer',
    categoryTag: 'CUSTOMIZER',
    keywords: [
      'appearance',
      'aesthetics',
      'customizer',
      'customize',
      'theme',
      'presets',
      'dusk horizon',
      'la plage',
      'blind light',
      'velvet maroon',
      'colors',
      'fonts',
    ],
  },
  {
    id: 'sec-security',
    title: 'Security, Password Rotation & TOTP 2FA MFA',
    breadcrumb: 'ADMIN › SECURITY & MFA',
    description: 'Enable authenticator two-factor authentication, rotate password, or refresh session.',
    targetRoute: '/admin/security',
    categoryTag: 'SECURITY',
    keywords: ['security', 'password', 'mfa', '2fa', 'totp', 'authenticator', 'session', 'rotate'],
  },
  {
    id: 'sec-audit',
    title: 'Tamper-Evident Audit Logs & SIEM Export',
    breadcrumb: 'ADMIN › AUDIT LOGS',
    description: 'Verify SHA-256 audit hash chain integrity and download signed JSON audit history.',
    targetRoute: '/admin/audit',
    categoryTag: 'AUDIT',
    keywords: ['audit', 'logs', 'history', 'siem', 'export', 'hash', 'chain', 'compliance'],
  },
  {
    id: 'sec-resume-maker',
    title: 'LaTeX Resume Maker & Snapshot Downloader',
    breadcrumb: 'ADMIN › RESUME MAKER',
    description: 'Compile monochrome blue-headed LaTeX resume from live portfolio DB on demand (keeps current + 1 previous snapshot).',
    targetRoute: '/admin/resume',
    categoryTag: 'RESUME',
    keywords: ['resume', 'cv', 'latex', 'tex', 'pdf', 'download', 'maker', 'generate'],
  },
  {
    id: 'sec-version',
    title: 'Portfolio Version Switcher (V1 / V2)',
    breadcrumb: 'ADMIN › VERSION',
    description: 'Toggle which portfolio design (V1 Classic Velvet or V2 Studio Vault) is live on your main domain.',
    targetRoute: '/admin/version',
    categoryTag: 'VERSION',
    keywords: ['version', 'v1', 'v2', 'toggle', 'switch', 'design', 'theme', 'live'],
  },
];

export function searchAdminRecommendations(
  query: string,
  certificates: CertificateItem[] = [],
  projects: ProjectItem[] = []
): AdminSearchSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return STATIC_ADMIN_INDEX.slice(0, 6).map((item) => ({
      id: item.id,
      title: item.title,
      breadcrumb: item.breadcrumb,
      description: item.description,
      targetRoute: item.targetRoute,
      categoryTag: item.categoryTag,
      score: 1,
    }));
  }

  const tokens = q.split(/[\s,+/]+/).filter(Boolean);
  const results: AdminSearchSuggestion[] = [];

  const scoreItem = (
    title: string,
    desc: string,
    keywords: string[]
  ): number => {
    const tLower = title.toLowerCase();
    const dLower = desc.toLowerCase();
    let score = 0;
    if (tLower === q) score += 120;
    else if (tLower.includes(q)) score += 70;

    for (const tok of tokens) {
      if (tLower.includes(tok)) score += 40;
      if (keywords.some((k) => k === tok)) score += 45;
      else if (keywords.some((k) => k.includes(tok))) score += 24;
      if (dLower.includes(tok)) score += 14;
    }
    return score;
  };

  for (const item of STATIC_ADMIN_INDEX) {
    const score = scoreItem(item.title, item.description, item.keywords);
    if (score > 0) {
      results.push({ ...item, score });
    }
  }

  // Include searchable Frontend Customizer fields directly in global recommendations
  for (const field of CUSTOMIZER_CATALOG) {
    const score = scoreItem(field.label, field.description, [
      ...field.keywords,
      field.category,
      field.key,
    ]);
    if (score > 0) {
      results.push({
        id: `custom-${field.key}`,
        title: field.label,
        breadcrumb: `ADMIN › APPEARANCE & TEXT › ${field.category.toUpperCase()}`,
        description: field.description,
        targetRoute: `/admin/customizer?q=${encodeURIComponent(field.label)}`,
        categoryTag: 'AESTHETICS',
        score,
      });
    }
  }

  // Include live user certificates & projects so typing a specific cert/project finds its page
  for (const cert of certificates) {
    const score = scoreItem(cert.title, `${cert.issuer} ${cert.skills}`, [
      cert.issuer.toLowerCase(),
      cert.kind,
      'certificate',
      'badge',
    ]);
    if (score > 15) {
      results.push({
        id: `cert-${cert.id}`,
        title: cert.title,
        breadcrumb: `ADMIN › CERTIFICATIONS › ${cert.issuer.toUpperCase()}`,
        description: `Issued ${cert.issued_date} · Manage or inspect uploaded credential`,
        targetRoute: '/admin/certifications',
        categoryTag: 'CERTIFICATE',
        score,
      });
    }
  }

  for (const proj of projects) {
    const score = scoreItem(proj.title, `${proj.category} ${proj.stack}`, [
      proj.category.toLowerCase(),
      'project',
    ]);
    if (score > 15) {
      results.push({
        id: `proj-${proj.id}`,
        title: proj.title,
        breadcrumb: `ADMIN › PROJECTS › ${proj.category.toUpperCase()}`,
        description: `${proj.period} · ${proj.metric}`,
        targetRoute: '/admin/projects',
        categoryTag: 'PROJECT',
        score,
      });
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, 8);
}
