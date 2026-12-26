import * as THREE from 'three';
import type {
  CertificateItem,
  PortfolioDataResponse,
} from '../../lib/types.ts';
import { buildArchiveShelfGroups } from '../../v3_3/world/exhibits/exhibitRegistry.ts';
import type { PocketPlateId } from '../settings/pocketSettings.ts';

export type CertFilterKey = 'ALL' | 'CERTIFICATE' | 'BADGE' | 'CLAUDE' | 'KAGGLE' | 'OTHER';

export interface BannerActionLink {
  label: string;
  href: string;
}

export interface BannerPageState {
  plateId: PocketPlateId | null;
  certFilter: CertFilterKey;
  page: number;
  revealProgress: number;
}

function safeHref(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const s = raw.trim();
  return /^https?:\/\//i.test(s) || s.startsWith('/') || s.startsWith('mailto:') ? s : undefined;
}

function filterCertificatesV2(
  certs: CertificateItem[],
  certFilter: CertFilterKey
): {
  visible: CertificateItem[];
  groups: Array<{ key: CertFilterKey; label: string; count: number }>;
} {
  const onlyCerts = certs.filter((c) => (c.kind || 'certificate').toLowerCase() === 'certificate');
  const onlyBadges = certs.filter((c) => (c.kind || 'certificate').toLowerCase() === 'badge');
  const archiveGroups = buildArchiveShelfGroups(certs);

  const groups: Array<{ key: CertFilterKey; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: certs.length },
    { key: 'CERTIFICATE', label: 'Certificates', count: onlyCerts.length },
    { key: 'BADGE', label: 'Badges', count: onlyBadges.length },
  ];

  for (const ag of archiveGroups) {
    if (ag.key === 'CLAUDE' || ag.key === 'KAGGLE') {
      groups.push({ key: ag.key as CertFilterKey, label: ag.label, count: ag.items.length });
    }
  }

  let visible = certs;
  if (certFilter === 'CERTIFICATE') visible = onlyCerts;
  else if (certFilter === 'BADGE') visible = onlyBadges;
  else if (certFilter !== 'ALL') {
    visible = archiveGroups.find((g) => g.key === certFilter)?.items ?? certs;
  }

  return { visible, groups };
}

/**
 * Computes exact live pagination metadata, V2 filter pills & contextual external links
 * using real Portfolio-V1 `/media/` filenames (`image_name`, `logo_name`, `file_name`).
 */
export function resolveBannerMeta(
  plateId: PocketPlateId | null,
  data: PortfolioDataResponse | null,
  certFilter: CertFilterKey,
  requestedPage: number
): {
  totalPages: number;
  clampedPage: number;
  actions: BannerActionLink[];
  certGroups: Array<{ key: CertFilterKey; label: string; count: number }>;
} {
  if (!plateId) {
    return { totalPages: 1, clampedPage: 0, actions: [], certGroups: [] };
  }

  const profile = data?.profile ?? null;
  const projects = data?.projects ?? [];
  const certs = data?.certificates ?? [];
  const cgpaHistory = data?.cgpaHistory ?? [];
  const cust = data?.customizationV2 || data?.customization;
  const links = cust?.links;

  const { visible: visibleCerts, groups: certGroups } = filterCertificatesV2(certs, certFilter);

  if (plateId === 'projects') {
    const totalPages = Math.max(1, projects.length);
    const clampedPage = Math.max(0, Math.min(totalPages - 1, requestedPage));
    const proj = projects[clampedPage];
    const actions: BannerActionLink[] = [];
    const repo = safeHref(proj?.repo_url);
    if (repo) actions.push({ label: 'Open Repository ↗', href: repo });
    return { totalPages, clampedPage, actions, certGroups };
  }

  if (plateId === 'certifications') {
    const perPage = 2;
    const totalPages = Math.max(1, Math.ceil(visibleCerts.length / perPage));
    const clampedPage = Math.max(0, Math.min(totalPages - 1, requestedPage));
    const slice = visibleCerts.slice(clampedPage * perPage, clampedPage * perPage + perPage);
    const actions: BannerActionLink[] = [];
    slice.forEach((c, i) => {
      const cred = safeHref(c.credential_url);
      const fileHref =
        c.file_size > 0 && c.file_name
          ? `/media/certificates/${encodeURIComponent(c.file_name)}`
          : undefined;
      if (cred) {
        actions.push({ label: `Verify #${clampedPage * perPage + i + 1} ↗`, href: cred });
      }
      if (fileHref) {
        actions.push({ label: `Document #${clampedPage * perPage + i + 1} ↗`, href: fileHref });
      }
    });
    return { totalPages, clampedPage, actions, certGroups };
  }

  if (plateId === 'education') {
    const totalPages = cgpaHistory.length > 0 ? 2 : 1;
    const clampedPage = Math.max(0, Math.min(totalPages - 1, requestedPage));
    return {
      totalPages,
      clampedPage,
      actions: [{ label: 'Open Resume PDF ↗', href: '/resume' }],
      certGroups,
    };
  }

  if (plateId === 'skills') {
    const actions: BannerActionLink[] = [];
    const lc = safeHref(links?.leetcodeUrl) || 'https://leetcode.com/u/karthikeya2503/';
    const kg = safeHref(links?.kaggleUrl) || 'https://www.kaggle.com/karthikeyaganugula';
    actions.push({ label: 'LeetCode ↗', href: lc }, { label: 'Kaggle ↗', href: kg });
    return { totalPages: 1, clampedPage: 0, actions, certGroups };
  }

  if (plateId === 'resume') {
    const email = profile?.email || 'karthikeyaganugula07@gmail.com';
    const actions: BannerActionLink[] = [
      { label: 'Open Resume PDF ↗', href: '/resume' },
      { label: 'GitHub ↗', href: safeHref(links?.githubUrl) || 'https://github.com/KarthikIsCodingNow/' },
      { label: 'LinkedIn ↗', href: safeHref(links?.linkedinUrl) || 'https://www.linkedin.com/in/karthikeya-ganugula/' },
      { label: 'Send Email ↗', href: `mailto:${email}` },
    ];
    return { totalPages: 1, clampedPage: 0, actions, certGroups };
  }

  const actions: BannerActionLink[] = [
    { label: 'Open Resume PDF ↗', href: '/resume' },
    { label: 'GitHub ↗', href: safeHref(links?.githubUrl) || 'https://github.com/KarthikIsCodingNow/' },
    { label: 'LinkedIn ↗', href: safeHref(links?.linkedinUrl) || 'https://www.linkedin.com/in/karthikeya-ganugula/' },
  ];
  return { totalPages: 1, clampedPage: 0, actions, certGroups };
}

/**
 * World-Space Exhibition TV Display Surface Renderer:
 * Renders the attract screen while exploring the floating islands (`plateId === null`),
 * and clears cleanly to a flush `#231f20 / #fbf8f2` matte TV backing when Presentation Mode
 * displays the live interactive HTML TV screen edge-to-edge in front — zero double text or popup borders.
 */
export class PresentationBannerRenderer {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;

  private readonly ctx: CanvasRenderingContext2D;
  private lastSignature = '';

  constructor(_onRedrawNeeded?: () => void) {
    void _onRedrawNeeded;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 2048;
    this.canvas.height = 1104;
    this.ctx = this.canvas.getContext('2d')!;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.flipY = true;
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
  }

  public render(
    state: BannerPageState,
    data: PortfolioDataResponse | null,
    loading: boolean
  ): void {
    const meta = resolveBannerMeta(state.plateId, data, state.certFilter, state.page);
    const sig = `${state.plateId}|${state.certFilter}|${meta.clampedPage}|${state.revealProgress.toFixed(2)}|${loading ? 1 : 0}`;
    if (sig === this.lastSignature) return;
    this.lastSignature = sig;

    const W = this.canvas.width;
    const H = this.canvas.height;
    const ctx = this.ctx;

    if (!state.plateId) {
      ctx.fillStyle = '#ebe5da';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#d3cbbd';
      ctx.lineWidth = 4;
      ctx.strokeRect(22, 22, W - 44, H - 44);
      ctx.fillStyle = '#24221f';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 52px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('SIX FLOATING ISLANDS — PORTFOLIO PAVILION', W * 0.5, H * 0.44);
      ctx.fillStyle = '#60584d';
      ctx.font = '700 29px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('Fly onto any blue pressure plate below to present live portfolio exhibits', W * 0.5, H * 0.54);
      ctx.textAlign = 'left';
      this.texture.needsUpdate = true;
      return;
    }

    ctx.fillStyle = '#231f20';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fbf8f2';
    ctx.fillRect(6, 6, W - 12, H - 12);
    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}
