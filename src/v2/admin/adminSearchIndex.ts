import { CUSTOMIZER_CATALOG } from '../lib/customization';
import type { CertificateItem, ProjectItem } from '../lib/types';

export interface SearchIndexItem {
  id: string;
  label: string;
  kind: 'Module' | 'Customizer' | 'Project' | 'Credential';
  keywords: string;
  route: string;
}

const ADMIN_MODULES: SearchIndexItem[] = [
  { id: 'mod-overview', label: 'Vault Overview', kind: 'Module', keywords: 'dashboard home stats summary', route: '/admin' },
  { id: 'mod-edu', label: 'Education Hub', kind: 'Module', keywords: 'academics degree cgpa inter school', route: '/admin/education' },
  { id: 'mod-btech', label: 'B.Tech & CGPA Ledger', kind: 'Module', keywords: 'btech university sgpa semester cgpa objective reorder', route: '/admin/education/btech' },
  { id: 'mod-inter', label: 'Intermediate (Class XII)', kind: 'Module', keywords: 'inter xii senior secondary board stream', route: '/admin/education/inter' },
  { id: 'mod-school', label: 'Secondary School (Class X)', kind: 'Module', keywords: 'school x secondary matriculation', route: '/admin/education/school' },
  { id: 'mod-certs', label: 'Certificates & Badges', kind: 'Module', keywords: 'credentials badges pdf issuer logo reorder', route: '/admin/certifications' },
  { id: 'mod-projects', label: 'Projects Ledger', kind: 'Module', keywords: 'projects github repo cover image stack metric reorder', route: '/admin/projects' },
  { id: 'mod-customizer', label: 'Site Customizer Studio', kind: 'Module', keywords: 'theme colors fonts copy links skills turntable speed zoom snap cards', route: '/admin/customizer' },
  { id: 'mod-resume', label: 'Resume & LaTeX Studio', kind: 'Module', keywords: 'resume latex tex pdf snapshot print a4', route: '/admin/resume' },
  { id: 'mod-security', label: 'Security & MFA Console', kind: 'Module', keywords: 'totp 2fa mfa password session refresh', route: '/admin/security' },
  { id: 'mod-audit', label: 'Audit Logs & Hash Chain', kind: 'Module', keywords: 'audit logs sha256 chain verify siem export', route: '/admin/audit' },
  { id: 'mod-version', label: 'Portfolio Version (V1 / V2)', kind: 'Module', keywords: 'version v1 v2 toggle switch live portfolio', route: '/admin/version' },
];

function scoreToken(token: string, label: string, keywords: string): number {
  const l = label.toLowerCase();
  const k = keywords.toLowerCase();
  if (l === token) return 120;
  if (l.startsWith(token)) return 95;
  if (l.includes(token)) return 78;
  if (k.split(/\s+/).some((w) => w.startsWith(token))) return 72;
  if (k.includes(token)) return 62;

  // Subsequence fuzzy fallback
  let qi = 0;
  let consecutive = 0;
  let score = 0;
  const combined = `${l} ${k}`;
  for (let i = 0; i < combined.length && qi < token.length; i++) {
    if (combined[i] === token[qi]) {
      qi++;
      consecutive++;
      score += 3 + consecutive * 2;
    } else {
      consecutive = 0;
    }
  }
  return qi === token.length ? Math.min(55, score) : 0;
}

export function searchAdminIndex(
  query: string,
  projects: ProjectItem[],
  certificates: CertificateItem[]
): SearchIndexItem[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return [];

  const customizerItems: SearchIndexItem[] = CUSTOMIZER_CATALOG.map((entry) => ({
    id: `cust-${entry.id}`,
    label: entry.label,
    kind: 'Customizer',
    keywords: `${entry.category} ${entry.description} ${entry.path} ${entry.keywords.join(' ')}`,
    route: `/admin/customizer?category=${encodeURIComponent(entry.category)}&q=${encodeURIComponent(entry.label)}`,
  }));

  const projectItems: SearchIndexItem[] = projects.map((p) => ({
    id: `proj-${p.id}`,
    label: p.title,
    kind: 'Project',
    keywords: `${p.category} ${p.stack} ${p.period} project`,
    route: `/admin/projects?focus=${p.id}`,
  }));

  const certItems: SearchIndexItem[] = certificates.map((c) => ({
    id: `cert-${c.id}`,
    label: c.title,
    kind: 'Credential',
    keywords: `${c.kind} ${c.issuer} ${c.skills} certificate badge`,
    route: `/admin/certifications?focus=${c.id}`,
  }));

  const all = [...ADMIN_MODULES, ...customizerItems, ...projectItems, ...certItems];

  return all
    .map((item) => {
      let total = 0;
      for (const tok of tokens) {
        const s = scoreToken(tok, item.label, item.keywords);
        if (s < 12) return { item, score: 0 };
        total += s;
      }
      return { item, score: total / tokens.length };
    })
    .filter((entry) => entry.score > 14)
    .sort((a, b) => b.score - a.score)
    .slice(0, 12)
    .map((entry) => entry.item);
}
