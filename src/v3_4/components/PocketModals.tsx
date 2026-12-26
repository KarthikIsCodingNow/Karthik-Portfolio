import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CertificateItem,
  PortfolioDataResponse,
  ProjectItem,
} from '../../lib/types';
import { soundEngine } from '../../v3_3/audio/soundEngine';
import { buildArchiveShelfGroups } from '../../v3_3/world/exhibits/exhibitRegistry';
import {
  DEFAULT_POCKET_SETTINGS,
  type PocketPlateId,
  type PocketQualityPreset,
  type PocketSettings,
} from '../settings/pocketSettings';
import { POCKET_PLATES } from '../world/pocketWorldData';
import {
  AI_MINECRAFT_SKIN_PROMPT,
  createBlankUvTemplateDataUrl,
  createDefaultSkinDataUrl,
  DEFAULT_OVERLAY_FLAGS,
  type MinecraftSkinOverlayFlags,
} from '../world/minecraftPlayerRig';

function safeHref(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const s = raw.trim();
  return /^https?:\/\//i.test(s) || s.startsWith('/') ? s : undefined;
}

export interface DialCardItem {
  id: string;
  eyebrow: string;
  badge: string;
  title: string;
  summary: string;
  meta: string;
  image?: string;
  detailDescription: string;
  tags: string[];
  primaryUrl?: string;
  primaryLabel?: string;
  secondaryUrl?: string;
  secondaryLabel?: string;
  tableRows?: Array<{ label: string; value: string }>;
}

const SECTION_SUBTITLES: Record<PocketPlateId, string> = {
  profile: 'Identity, Background & Research Summary',
  projects: 'Live Engineered Projects & Technical Builds',
  certifications: 'Verified Credentials, Issuer Badges & PDFs',
  education: 'Academic Progress, Semesters & Research Internship',
  skills: 'Languages, Systems, AI/ML & Competitive Programming',
  resume: 'Summit Destination — Official Resume & Direct Contact',
};

const MOD360 = (deg: number) => ((deg % 360) + 360) % 360;
const SHORTEST_DEG = (target: number, current: number) => {
  const diff = MOD360(target) - MOD360(current);
  return diff > 180 ? diff - 360 : diff < -180 ? diff + 360 : diff;
};

interface HingedDialCardProps {
  item: DialCardItem;
  index: number;
  total: number;
  baseAngleDeg: number;
  dialAngleDeg: number;
  radiusPx: number;
  activeZoneDeg: number;
  onSelectCenter: () => void;
  onReadMore: () => void;
}

const HingedDialCard: React.FC<HingedDialCardProps> = ({
  item,
  index,
  total,
  baseAngleDeg,
  dialAngleDeg,
  radiusPx,
  activeZoneDeg,
  onSelectCenter,
  onReadMore,
}) => {
  const currentAngle = MOD360(baseAngleDeg + dialAngleDeg);
  const distToFront = Math.abs(currentAngle > 180 ? 360 - currentAngle : currentAngle);

  let hingeRotateX = 0;
  if (distToFront < activeZoneDeg) {
    const progress = 1 - distToFront / activeZoneDeg;
    const smooth = progress * progress * (3 - 2 * progress);
    hingeRotateX = -72 * smooth;
  }

  const isFront = distToFront < Math.max(18, activeZoneDeg * 0.45);
  const opacity = distToFront > 110 ? Math.max(0.24, 1 - (distToFront - 110) / 75) : 1;
  const zIndex = Math.round(140 - distToFront * 0.5);

  return (
    <div
      className="v2p-rotary-dial-slot"
      style={{
        transform: `rotateZ(${baseAngleDeg}deg) translateY(-${radiusPx}px)`,
        zIndex,
      }}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          if (isFront) onReadMore();
          else onSelectCenter();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (isFront) onReadMore();
            else onSelectCenter();
          }
        }}
        className={`v2p-rotary-hinged-card${isFront ? ' is-front' : ''}`}
        style={{
          opacity,
          transform: `rotateX(${hingeRotateX}deg)`,
        }}
      >
        <div className="v2p-card-head">
          <span className="v2p-card-index">
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          <span className="v2p-card-badge">{item.badge}</span>
        </div>

        {item.image ? (
          <div className="v2p-card-thumb">
            <img src={item.image} alt={item.title} loading="lazy" />
          </div>
        ) : (
          <div
            className="v2p-card-thumb"
            style={{ background: '#171717', color: '#ffff02', fontSize: '11px', fontWeight: 900, letterSpacing: '0.1em' }}
          >
            {item.eyebrow.toUpperCase()}
          </div>
        )}

        <h3 className="v2p-card-title">{item.title}</h3>
        <p className="v2p-card-summary">{item.summary}</p>

        <div className="v2p-card-footer">
          <span className="v2p-card-meta">{item.meta}</span>
          <button
            type="button"
            className="v2p-read-more-btn"
            onClick={(e) => {
              e.stopPropagation();
              onReadMore();
            }}
          >
            Read more →
          </button>
        </div>
      </div>
    </div>
  );
};

export const PocketSectionModal: React.FC<{
  plateId: PocketPlateId;
  data: PortfolioDataResponse | null;
  loading: boolean;
  error: string | null;
  inline?: boolean;
  onSelectPlate: (id: PocketPlateId) => void;
  onClose: () => void;
}> = ({ plateId, data, loading, error, inline = false, onSelectPlate, onClose }) => {
  const [certFilter, setCertFilter] = useState<'ALL' | 'CLAUDE' | 'KAGGLE' | 'OTHER'>('ALL');
  const [expandedItem, setExpandedItem] = useState<DialCardItem | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const profile = data?.profile ?? null;
  const projects = data?.projects ?? [];
  const certs = data?.certificates ?? [];
  const cgpaHistory = data?.cgpaHistory ?? [];
  const cust = data?.customizationV2 || data?.customization;
  const skills = cust?.skills;
  const links = cust?.links;

  const archiveGroups = useMemo(() => buildArchiveShelfGroups(certs), [certs]);
  const visibleCerts: CertificateItem[] = useMemo(
    () => archiveGroups.find((g) => g.key === certFilter)?.items ?? certs,
    [archiveGroups, certFilter, certs]
  );

  // Build crisp turntable card decks for all 6 Islands from LIVE database payload
  const cards: DialCardItem[] = useMemo(() => {
    const custAssets = cust?.assets;
    const custCopy = cust?.copy;
    const email = profile?.email || 'karthikeyaganugula07@gmail.com';
    const phone = profile?.phone || '+91 9281461306';
    const fullName = profile?.full_name || 'Ganugula Sai Sreekar Karthikeya';
    const cgpaText = profile?.current_cgpa
      ? `${Number(profile.current_cgpa).toFixed(2)} CGPA`
      : '9.41 CGPA';

    const splitTags = (raw?: string | null, fallback: string[] = []): string[] =>
      raw
        ? raw
            .split(/[,\u2022|]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        : fallback;

    if (plateId === 'profile') {
      return [
        {
          id: 'prof-identity',
          eyebrow: 'Profile',
          badge: cgpaText,
          title: fullName,
          summary: `${profile?.degree || 'B.Tech CSE'} • ${profile?.institution || 'SRM University AP'} (${profile?.graduation_year || '2027'})`,
          meta: profile?.location || 'Vijayawada',
          image: custAssets?.portraitUrl || undefined,
          detailDescription:
            profile?.objective ||
            'Passionate CSE undergraduate building high-craft interactive systems, full-stack applications, AI/ML tooling, and playful web graphics.',
          tags: [profile?.degree || 'B.Tech CSE', cgpaText, profile?.location || 'Vijayawada', profile?.availability_status || 'Open to Opportunities'],
          primaryUrl: '/resume',
          primaryLabel: 'Open Resume PDF ↗',
          secondaryUrl: safeHref(links?.githubUrl) || 'https://github.com/KarthikIsCodingNow/',
          secondaryLabel: 'GitHub ↗',
        },
        {
          id: 'prof-craft',
          eyebrow: 'Focus',
          badge: 'Engineering',
          title: 'Interactive WebGL, Full-Stack & Applied AI',
          summary: 'Combining real-time 3D/physics engines, React UI craft, Postgres APIs, and applied machine learning.',
          meta: 'Production & Game Dev',
          detailDescription:
            'Built across multiple portfolio evolutions (Win98 Diary, ASCII Terminal, 3D RPG Village, and Six Floating Islands in Blender + Rapier 3D) alongside AI/computer-vision internship work in Forest Ecology at SRM University AP.',
          tags: ['Three.js + Blender', 'Rapier 3D Physics', 'React + TypeScript', 'Express + Neon Postgres'],
        },
        {
          id: 'prof-connect',
          eyebrow: 'Contact',
          badge: 'Reach Out',
          title: email,
          summary: `Direct Phone: ${phone} • Active across GitHub, LinkedIn, LeetCode & Kaggle.`,
          meta: profile?.location || 'Vijayawada',
          detailDescription: `Email: ${email} | Phone: ${phone} | Location: ${profile?.location || 'Vijayawada'}. Available for Software Engineering, Graphics/Frontend, and Applied AI roles.`,
          tags: ['GitHub', 'LinkedIn', 'LeetCode', 'Kaggle'],
          primaryUrl: safeHref(links?.linkedinUrl) || 'https://www.linkedin.com/in/karthikeya-ganugula/',
          primaryLabel: 'LinkedIn ↗',
          secondaryUrl: safeHref(links?.githubUrl) || 'https://github.com/KarthikIsCodingNow/',
          secondaryLabel: 'GitHub ↗',
        },
      ];
    }

    if (plateId === 'projects') {
      if (projects.length === 0) {
        return [
          {
            id: 'proj-empty',
            eyebrow: 'Projects',
            badge: 'Live Feed',
            title: loading ? 'Loading Projects…' : 'Portfolio Projects',
            summary: error || 'Fetching live project records from the portfolio database.',
            meta: 'Database',
            detailDescription: error || 'All live project builds appear here once synced.',
            tags: ['Portfolio API'],
          },
        ];
      }
      return projects.map((p: ProjectItem) => {
        const stackTags = splitTags(p.stack, ['Engineering']);
        const imgSrc = p.image_size > 0 && p.image_name ? `/media/projects/${p.id}` : undefined;
        return {
          id: `proj-${p.id}`,
          eyebrow: p.category || 'Project',
          badge: p.period || 'Build',
          title: p.title,
          summary: p.summary || 'Full-stack software & interactive build.',
          meta: p.metric || stackTags.slice(0, 3).join(' · ') || 'Engineering',
          image: imgSrc,
          detailDescription: `${p.summary || ''}${p.metric ? `\n\nImpact / Metric: ${p.metric}` : ''}`,
          tags: stackTags,
          primaryUrl: safeHref(p.repo_url),
          primaryLabel: 'GitHub / Repository ↗',
        };
      });
    }

    if (plateId === 'certifications') {
      if (visibleCerts.length === 0) {
        return [
          {
            id: 'cert-empty',
            eyebrow: 'Certificates',
            badge: certFilter,
            title: 'No certificates in filter',
            summary: 'Switch filter tabs above to inspect verified credentials.',
            meta: '0 items',
            detailDescription: 'Select ALL, CLAUDE, KAGGLE, or OTHER above.',
            tags: [certFilter],
          },
        ];
      }
      return visibleCerts.map((c: CertificateItem) => {
        const imgThumb =
          c.file_mime?.startsWith('image/') && c.file_size > 0 && c.file_name
            ? `/media/certificates/${encodeURIComponent(c.file_name)}`
            : c.logo_size > 0 && c.logo_name
              ? `/media/logos/${encodeURIComponent(c.logo_name)}`
              : undefined;
        const skillTags = splitTags(c.skills);
        const pdfOrFile =
          c.file_size > 0 && c.file_name
            ? `/media/certificates/${encodeURIComponent(c.file_name)}`
            : undefined;
        return {
          id: `cert-${c.id}`,
          eyebrow: c.issuer || 'Verified',
          badge: c.issued_date || (c.kind === 'badge' ? 'Badge' : 'Credential'),
          title: c.title,
          summary: c.description || `Issued by ${c.issuer || 'Recognized Platform'}. Verified technical certification.`,
          meta: c.issuer || 'Verified',
          image: imgThumb,
          detailDescription:
            c.description ||
            `Completed and verified certification: "${c.title}" issued by ${c.issuer}${c.issued_date ? ` (${c.issued_date})` : ''}.`,
          tags: [c.issuer || 'Verified', c.issued_date || 'Certificate', c.credential_id || '', ...skillTags].filter(Boolean),
          primaryUrl: safeHref(c.credential_url) || pdfOrFile,
          primaryLabel: 'Verify Credential ↗',
          secondaryUrl: safeHref(c.credential_url) && pdfOrFile ? pdfOrFile : undefined,
          secondaryLabel: 'Certificate File ↗',
        };
      });
    }

    if (plateId === 'education') {
      const semRows = cgpaHistory.map((s) => ({
        label: s.semester_label,
        value: `CGPA ${Number(s.cgpa).toFixed(2)} · SGPA ${Number(s.sgpa).toFixed(2)}`,
      }));
      return [
        {
          id: 'edu-forest-ecology',
          eyebrow: 'Internship',
          badge: custCopy?.practicePeriod || 'Short Internship',
          title: `${custCopy?.practiceRole || 'AI/ML & Computer Vision Intern'} — ${custCopy?.practiceOrg || 'Forest Ecology Dept, SRM AP'}`,
          summary:
            custCopy?.practiceSummary ||
            'Completed a short research internship at the Forest Ecology Department, SRM University AP.',
          meta: custCopy?.practiceOrg || 'SRM University AP',
          image: custAssets?.experienceImageUrl || undefined,
          detailDescription:
            custCopy?.practiceSummary ||
            'Research internship in the Forest Ecology Department at SRM University AP focused on computer vision, tree biomass estimation, sensor fusion, and 3D spatial pipelines.',
          tags: ['Forest Ecology Dept', 'SRM University AP', 'Computer Vision', 'AI/ML'],
        },
        {
          id: 'edu-srm',
          eyebrow: 'Education',
          badge: cgpaText,
          title: `${profile?.institution || 'SRM University'} — ${profile?.degree || 'B.Tech CSE'}`,
          summary: `Pursuing Computer Science & Engineering (${profile?.current_semester || 'UG'}) with ${cgpaText}.`,
          meta: profile?.graduation_year || 'Class of 2027',
          image: custAssets?.srmLogoUrl || undefined,
          detailDescription:
            'Core focus across Algorithms, Operating Systems, Databases, Machine Learning, Computer Graphics, and Software Architecture.',
          tags: [profile?.institution || 'SRM University', 'Computer Science', cgpaText, 'Algorithms & Systems'],
          tableRows: semRows,
        },
        {
          id: 'edu-semesters',
          eyebrow: 'Academic History',
          badge: `${cgpaHistory.length || 4} Terms`,
          title: 'Semester Progress & Prior Education',
          summary:
            semRows.length > 0
              ? semRows.map((r) => `${r.label}: ${r.value}`).join(' • ')
              : `12th: ${profile?.inter_score || 'Distinction'} • 10th: ${profile?.school_score || 'Distinction'}`,
          meta: 'Transcript & Roots',
          detailDescription: `B.Tech Semester History plus ${profile?.inter_institution || 'Intermediate'} (${profile?.inter_score || ''}) and ${profile?.school_institution || 'School'} (${profile?.school_score || ''}).`,
          tags: ['Academic Record', cgpaText, profile?.inter_board || 'MPC', profile?.school_board || 'CBSE'].filter(Boolean),
          tableRows: [
            ...semRows,
            ...(profile?.inter_institution
              ? [{ label: `Class 12 (${profile.inter_institution})`, value: profile.inter_score || profile.inter_year }]
              : []),
            ...(profile?.school_institution
              ? [{ label: `Class 10 (${profile.school_institution})`, value: profile.school_score || profile.school_year }]
              : []),
          ],
        },
      ];
    }

    if (plateId === 'skills') {
      const catList = [
        {
          title: 'Languages & Core CS',
          items: splitTags(skills?.languages, ['C++', 'Python', 'TypeScript', 'JavaScript', 'SQL']),
        },
        {
          title: 'Systems, Frontend & 3D Web',
          items: splitTags(skills?.systemsAndWeb, ['React', 'Three.js', 'Rapier 3D', 'Node.js', 'Express', 'PostgreSQL']),
        },
        {
          title: 'AI, Machine Learning & Data',
          items: splitTags(skills?.aiAndData, ['PyTorch', 'Scikit-Learn', 'Pandas', 'Blender Python', 'MLOps']),
        },
        {
          title: 'Competitive Programming & Tooling',
          items: splitTags(skills?.competitiveProgramming, ['Algorithms & DSA', 'LeetCode', 'Kaggle', 'Git', 'Docker']),
        },
      ];
      const out: DialCardItem[] = catList.map((cat, idx) => ({
        id: `skill-${idx}`,
        eyebrow: 'Stack',
        badge: `${cat.items.length} Skills`,
        title: cat.title,
        summary: cat.items.join(' • '),
        meta: 'Production Tested',
        detailDescription: `Core proficiency and production usage across ${cat.title}: ${cat.items.join(', ')}.`,
        tags: cat.items,
      }));
      out.push({
        id: 'skill-cp',
        eyebrow: 'Achievements',
        badge: 'Milestones',
        title: 'Competitive Programming & Portfolio Builds',
        summary: 'Active solver on LeetCode, Kaggle ML notebooks, and builder of multi-generation interactive web apps.',
        meta: 'Continuous Craft',
        detailDescription:
          'Combined strong DSA foundations on LeetCode with end-to-end engineering spanning win98/ASCII diaries and Blender-authored WebGL worlds.',
        tags: ['LeetCode', 'Kaggle', 'Blender Pipeline', 'Rapier Physics'],
        primaryUrl: safeHref(links?.leetcodeUrl) || 'https://leetcode.com/u/karthikeya2503/',
        primaryLabel: 'LeetCode ↗',
        secondaryUrl: safeHref(links?.kaggleUrl) || 'https://www.kaggle.com/karthikeyaganugula',
        secondaryLabel: 'Kaggle ↗',
      });
      return out;
    }

    // plateId === 'resume'
    return [
      {
        id: 'res-pdf',
        eyebrow: 'Summit Document',
        badge: 'Official PDF',
        title: 'Resume — Download / View PDF',
        summary: 'Complete up-to-date curriculum vitae with experience, projects, education & technical stack.',
        meta: 'Ready to Review',
        detailDescription: `Candidate: ${fullName} • ${cgpaText} • ${profile?.degree || 'B.Tech CSE'}. Click below to open or print the official Resume PDF.`,
        tags: ['PDF Resume', cgpaText, 'Software Engineering'],
        primaryUrl: '/resume',
        primaryLabel: 'Open Resume PDF ↗',
      },
      {
        id: 'res-direct',
        eyebrow: 'Direct Line',
        badge: 'Fast Reply',
        title: email,
        summary: `Phone: ${phone} • Based in ${profile?.location || 'Vijayawada'}.`,
        meta: 'Contact Details',
        detailDescription: `Reach out directly via email (${email}) or phone (${phone}).`,
        tags: [email, phone, profile?.location || 'Vijayawada'],
        primaryUrl: `mailto:${email}`,
        primaryLabel: 'Send Email ↗',
      },
      {
        id: 'res-links',
        eyebrow: 'Socials',
        badge: 'Profiles',
        title: 'GitHub, LinkedIn, LeetCode & Kaggle',
        summary: 'Explore repositories, open-source code, ML notebooks & professional updates.',
        meta: 'External Links',
        detailDescription: 'Direct verified links across engineering & competitive platforms.',
        tags: ['GitHub', 'LinkedIn', 'LeetCode', 'Kaggle'],
        primaryUrl: safeHref(links?.githubUrl) || 'https://github.com/KarthikIsCodingNow/',
        primaryLabel: 'GitHub ↗',
        secondaryUrl: safeHref(links?.linkedinUrl) || 'https://www.linkedin.com/in/karthikeya-ganugula/',
        secondaryLabel: 'LinkedIn ↗',
      },
    ];
  }, [plateId, profile, cust, projects, visibleCerts, certFilter, cgpaHistory, skills, links, loading, error]);

  // Physics-smoothed rotating dial angle state (derived directly from Portfolio-V2 RotaryDialModal)
  const stepAngle = 360 / Math.max(1, cards.length);
  const [dialAngle, setDialAngle] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const dialAngleRef = useRef(0);
  const targetAngleRef = useRef<number | null>(null);
  const draggingRef = useRef(false);
  const lastDragPointerDegRef = useRef(0);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    dialAngleRef.current = 0;
    targetAngleRef.current = 0;
    setDialAngle(0);
    setActiveIndex(0);
    setExpandedItem(null);
  }, [plateId, certFilter]);

  const snapToIndex = useCallback(
    (idx: number) => {
      const len = cards.length || 1;
      const wrapped = ((idx % len) + len) % len;
      const desired = -(wrapped * stepAngle);
      const diff = SHORTEST_DEG(desired, dialAngleRef.current);
      targetAngleRef.current = dialAngleRef.current + diff;
      setActiveIndex(wrapped);
    },
    [cards.length, stepAngle]
  );

  // Smooth spring animation loop for turntable & magnetic snap
  useEffect(() => {
    let alive = true;
    const tick = () => {
      if (!alive) return;
      if (!draggingRef.current && targetAngleRef.current !== null) {
        const err = targetAngleRef.current - dialAngleRef.current;
        if (Math.abs(err) < 0.06) {
          dialAngleRef.current = targetAngleRef.current;
          targetAngleRef.current = null;
        } else {
          dialAngleRef.current += err * 0.16;
        }
        setDialAngle(dialAngleRef.current);
      }
      const norm = MOD360(-dialAngleRef.current);
      const nearest = Math.round(norm / stepAngle) % Math.max(1, cards.length);
      setActiveIndex(nearest);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(rafRef.current);
    };
  }, [cards.length, stepAngle]);

  // Keyboard Navigation inside modal (`←` / `→` rotate turntable, `Esc` closes expanded or modal)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (expandedItem) setExpandedItem(null);
        else onClose();
      } else if (!expandedItem && (e.code === 'ArrowRight' || e.code === 'KeyD')) {
        e.preventDefault();
        snapToIndex(activeIndex + 1);
      } else if (!expandedItem && (e.code === 'ArrowLeft' || e.code === 'KeyA')) {
        e.preventDefault();
        snapToIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, expandedItem, onClose, snapToIndex]);

  const getPointerDegOnKnob = (clientX: number, clientY: number) => {
    const el = knobRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const onKnobPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    draggingRef.current = true;
    targetAngleRef.current = null;
    lastDragPointerDegRef.current = getPointerDegOnKnob(e.clientX, e.clientY);
  };

  const onKnobPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    const deg = getPointerDegOnKnob(e.clientX, e.clientY);
    let delta = deg - lastDragPointerDegRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    lastDragPointerDegRef.current = deg;
    dialAngleRef.current += delta;
    setDialAngle(dialAngleRef.current);
  };

  const onKnobPointerUp = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    const nearestIdx = Math.round(MOD360(-dialAngleRef.current) / stepAngle) % Math.max(1, cards.length);
    snapToIndex(nearestIdx);
  };

  const meta = POCKET_PLATES.find((p) => p.id === plateId)!;
  const radiusPx = cards.length <= 3 ? 195 : 225;
  const activeZoneDeg = Math.min(72, Math.max(38, stepAngle * 0.72));

  if (inline) {
    // True Inline 3D Banner Turntable (zero fullscreen modal/popup!)
    return (
      <div className="v2p-rotary-inline-shell" onClick={(e) => e.stopPropagation()}>
        <div className="v2s-inline-bar">
          <button
            type="button"
            onClick={() => {
              soundEngine.playMenuClick();
              if (expandedItem) setExpandedItem(null);
              else onClose();
            }}
            className="v2s-mono-pill-btn is-primary"
          >
            {expandedItem ? '← Back to 3D Dial' : '← Back to Slide View'}
          </button>
          <span className="v2s-mono-eyebrow">
            {expandedItem ? expandedItem.title : '3D ROTARY SHOWCASE • DRAG KNOB OR CLICK FRONT CARD'}
          </span>
        </div>

        {expandedItem ? (
          <div className="v2p-16x9-inline-card">
            <div className="v2p-16x9-media">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="v2p-rotary-eyebrow">{expandedItem.eyebrow}</span>
                <span className="v2p-card-badge">{expandedItem.badge}</span>
              </div>
              <div className="v2p-16x9-media-frame">
                {expandedItem.image ? (
                  <img src={expandedItem.image} alt={expandedItem.title} />
                ) : (
                  <div style={{ textAlign: 'center', padding: '16px', color: '#171717', fontWeight: 900, fontSize: '18px' }}>
                    {expandedItem.title}
                  </div>
                )}
              </div>
              <span style={{ fontSize: '11px', fontWeight: 800, color: '#555555' }}>
                {expandedItem.meta}
              </span>
            </div>

            <div className="v2p-16x9-body">
              <h3 className="v2p-16x9-title">{expandedItem.title}</h3>
              <p className="v2p-16x9-text">{expandedItem.detailDescription}</p>
              {expandedItem.tableRows && expandedItem.tableRows.length > 0 && (
                <div style={{ display: 'grid', gap: '5px', marginTop: '4px' }}>
                  {expandedItem.tableRows.map((row) => (
                    <div
                      key={row.label}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        background: '#f5f5f5',
                        border: '1px solid #e0e0e0',
                        borderRadius: '6px',
                        padding: '5px 9px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                      }}
                    >
                      <span>{row.label}</span>
                      <span style={{ fontWeight: 900 }}>{row.value}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="v2p-16x9-tags">
                {expandedItem.tags.map((t) => (
                  <span key={t} className="v2p-16x9-tag">{t}</span>
                ))}
              </div>
              <div className="v2p-16x9-actions">
                {expandedItem.primaryUrl && (
                  <a href={expandedItem.primaryUrl} target="_blank" rel="noopener noreferrer" className="v2p-action-link">
                    {expandedItem.primaryLabel || 'Open ↗'}
                  </a>
                )}
                {expandedItem.secondaryUrl && (
                  <a href={expandedItem.secondaryUrl} target="_blank" rel="noopener noreferrer" className="v2p-action-link secondary">
                    {expandedItem.secondaryLabel || 'Source ↗'}
                  </a>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div
              className="v2p-rotary-stage v2p-rotary-stage-inline"
              onWheel={(e) => {
                const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
                if (Math.abs(delta) > 8) snapToIndex(activeIndex + (delta > 0 ? 1 : -1));
              }}
            >
              <div className="v2p-rotary-plate-tilt">
                <div className="v2p-rotary-flat-disc" style={{ transform: `rotate(${dialAngle}deg)` }}>
                  <div className="v2p-rotary-platter-surface">
                    <div className="v2p-rotary-platter-ring" />
                  </div>
                  {cards.map((item, idx) => (
                    <HingedDialCard
                      key={item.id}
                      item={item}
                      index={idx}
                      total={cards.length}
                      baseAngleDeg={idx * stepAngle}
                      dialAngleDeg={dialAngle}
                      radiusPx={radiusPx}
                      activeZoneDeg={activeZoneDeg}
                      onSelectCenter={() => {
                        soundEngine.playMenuClick();
                        snapToIndex(idx);
                      }}
                      onReadMore={() => {
                        soundEngine.playMemoryUnlock(false);
                        setExpandedItem(item);
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="v2p-rotary-bottom">
              <div className="v2p-rotary-controls">
                <button
                  type="button"
                  className="v2p-step-btn"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    snapToIndex(activeIndex - 1);
                  }}
                  aria-label="Rotate previous"
                >
                  ‹
                </button>
                <div
                  ref={knobRef}
                  className="v2p-rotary-knob"
                  style={{ transform: `rotate(${dialAngle * 1.35}deg)` }}
                  onPointerDown={onKnobPointerDown}
                  onPointerMove={onKnobPointerMove}
                  onPointerUp={onKnobPointerUp}
                  onPointerCancel={onKnobPointerUp}
                  title="Drag knob to spin the circular deck"
                >
                  <div className="v2p-rotary-knob-dot" />
                </div>
                <button
                  type="button"
                  className="v2p-step-btn"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    snapToIndex(activeIndex + 1);
                  }}
                  aria-label="Rotate next"
                >
                  ›
                </button>
              </div>
              <div className="v2p-quick-strip">
                {cards.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => snapToIndex(idx)}
                    className={`v2p-quick-chip${idx === activeIndex ? ' is-active' : ''}`}
                    title={c.title}
                  >
                    {c.title}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      className="v2p-rotary-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={meta.title}
      onClick={onClose}
    >
      <div className="v2p-rotary-shell" onClick={(e) => e.stopPropagation()}>
        {/* Crisp V2 Top Navigation Header */}
        <div className="v2p-rotary-topbar">
          <div className="v2p-rotary-brand">
            <span className="v2p-rotary-eyebrow">
              Island {meta.shortcutNum} • {SECTION_SUBTITLES[plateId]}
            </span>
            <h2 className="v2p-rotary-heading">{meta.title}</h2>
          </div>

          <div className="v2p-section-tabs">
            {POCKET_PLATES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPlate(p.id)}
                className={`v2p-section-tab${p.id === plateId ? ' is-active' : ''}`}
              >
                {p.shortcutNum}. {p.shortLabel}
              </button>
            ))}
          </div>

          <button type="button" onClick={onClose} className="v2p-rotary-close" aria-label="Close popup">
            ×
          </button>
        </div>

        {/* Certifications Live Issuer Filter Pills */}
        {plateId === 'certifications' && (
          <div className="v2p-filter-bar">
            {archiveGroups.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setCertFilter(g.key)}
                className={`v2p-filter-pill${certFilter === g.key ? ' is-active' : ''}`}
              >
                {g.label} ({g.items.length})
              </button>
            ))}
          </div>
        )}

        {/* Oblique 3D Rotating Flat Circle Stage (derived from Portfolio-V2) */}
        <div
          className="v2p-rotary-stage"
          onWheel={(e) => {
            const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
            if (Math.abs(delta) > 8) {
              snapToIndex(activeIndex + (delta > 0 ? 1 : -1));
            }
          }}
        >
          <div className="v2p-rotary-plate-tilt">
            <div className="v2p-rotary-flat-disc" style={{ transform: `rotate(${dialAngle}deg)` }}>
              <div className="v2p-rotary-platter-surface">
                <div className="v2p-rotary-platter-ring" />
              </div>

              {cards.map((item, idx) => (
                <HingedDialCard
                  key={item.id}
                  item={item}
                  index={idx}
                  total={cards.length}
                  baseAngleDeg={idx * stepAngle}
                  dialAngleDeg={dialAngle}
                  radiusPx={radiusPx}
                  activeZoneDeg={activeZoneDeg}
                  onSelectCenter={() => {
                    soundEngine.playMenuClick();
                    snapToIndex(idx);
                  }}
                  onReadMore={() => {
                    soundEngine.playMemoryUnlock(false);
                    setExpandedItem(item);
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Rotary Knob & Quick Card Strip */}
        <div className="v2p-rotary-bottom">
          <div className="v2p-rotary-controls">
            <button
              type="button"
              className="v2p-step-btn"
              onClick={() => {
                soundEngine.playMenuClick();
                snapToIndex(activeIndex - 1);
              }}
              aria-label="Rotate previous"
            >
              ‹
            </button>

            <div
              ref={knobRef}
              className="v2p-rotary-knob"
              style={{ transform: `rotate(${dialAngle * 1.35}deg)` }}
              onPointerDown={onKnobPointerDown}
              onPointerMove={onKnobPointerMove}
              onPointerUp={onKnobPointerUp}
              onPointerCancel={onKnobPointerUp}
              title="Drag knob to spin the circular deck"
            >
              <div className="v2p-rotary-knob-dot" />
            </div>

            <button
              type="button"
              className="v2p-step-btn"
              onClick={() => {
                soundEngine.playMenuClick();
                snapToIndex(activeIndex + 1);
              }}
              aria-label="Rotate next"
            >
              ›
            </button>
          </div>

          <div className="v2p-quick-strip">
            {cards.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => snapToIndex(idx)}
                className={`v2p-quick-chip${idx === activeIndex ? ' is-active' : ''}`}
                title={c.title}
              >
                {c.title}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* V2 Expanded 16:9 Card Inspection Modal */}
      {expandedItem && (
        <div
          className="v2p-16x9-backdrop"
          onClick={(e) => {
            e.stopPropagation();
            setExpandedItem(null);
          }}
        >
          <div className="v2p-16x9-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setExpandedItem(null)}
              className="v2p-rotary-close"
              style={{ position: 'absolute', top: '12px', right: '12px', zIndex: 5 }}
              aria-label="Close card detail"
            >
              ×
            </button>

            <div className="v2p-16x9-media">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="v2p-rotary-eyebrow">{expandedItem.eyebrow}</span>
                <span className="v2p-card-badge">{expandedItem.badge}</span>
              </div>
              <div className="v2p-16x9-media-frame">
                {expandedItem.image ? (
                  <img src={expandedItem.image} alt={expandedItem.title} />
                ) : (
                  <div style={{ textAlign: 'center', padding: '16px', color: '#171717', fontWeight: 900, fontSize: '18px' }}>
                    {expandedItem.title}
                  </div>
                )}
              </div>
              <span style={{ fontSize: '11px', fontWeight: 800, color: '#555555' }}>
                {expandedItem.meta}
              </span>
            </div>

            <div className="v2p-16x9-body">
              <h3 className="v2p-16x9-title">{expandedItem.title}</h3>
              <p className="v2p-16x9-text">{expandedItem.detailDescription}</p>

              {expandedItem.tableRows && expandedItem.tableRows.length > 0 && (
                <div style={{ display: 'grid', gap: '5px', marginTop: '4px' }}>
                  {expandedItem.tableRows.map((row) => (
                    <div
                      key={row.label}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        background: '#f5f5f5',
                        border: '1px solid #e0e0e0',
                        borderRadius: '6px',
                        padding: '5px 9px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                      }}
                    >
                      <span>{row.label}</span>
                      <span style={{ fontWeight: 900 }}>{row.value}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="v2p-16x9-tags">
                {expandedItem.tags.map((t) => (
                  <span key={t} className="v2p-16x9-tag">
                    {t}
                  </span>
                ))}
              </div>

              <div className="v2p-16x9-actions">
                {expandedItem.primaryUrl && (
                  <a
                    href={expandedItem.primaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="v2p-action-link"
                  >
                    {expandedItem.primaryLabel || 'Open ↗'}
                  </a>
                )}
                {expandedItem.secondaryUrl && (
                  <a
                    href={expandedItem.secondaryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="v2p-action-link secondary"
                  >
                    {expandedItem.secondaryLabel || 'Source ↗'}
                  </a>
                )}
                {plateId === 'resume' && (
                  <button
                    type="button"
                    className="v2p-action-link secondary"
                    onClick={() => {
                      const em = profile?.email || 'karthikeyaganugula07@gmail.com';
                      navigator.clipboard?.writeText(em).catch(() => {});
                      setCopiedEmail(true);
                      window.setTimeout(() => setCopiedEmail(false), 1800);
                    }}
                  >
                    {copiedEmail ? 'Copied Email!' : 'Copy Email'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const PocketSettingsModal: React.FC<{
  settings: PocketSettings;
  skinUrl?: string | null;
  skinOverlay?: MinecraftSkinOverlayFlags;
  onChangeSkinUrl?: (url: string | null) => void;
  onChangeSkinOverlay?: (next: MinecraftSkinOverlayFlags) => void;
  onChange: (next: PocketSettings) => void;
  onResetSave: () => void;
  onClose: () => void;
}> = ({ settings, skinUrl, skinOverlay, onChangeSkinUrl, onChangeSkinOverlay, onChange, onResetSave, onClose }) => {
  const [promptCopied, setPromptCopied] = useState(false);
  const ov = skinOverlay ?? DEFAULT_OVERLAY_FLAGS;

  const triggerDownload = (href: string, filename: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    a.click();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const setF = <K extends keyof PocketSettings>(k: K, v: PocketSettings[K]) => onChange({ ...settings, [k]: v });

  return (
    <div className="v2p-rotary-backdrop" role="dialog" aria-modal="true" aria-label="Six Islands Settings" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="v2p-rotary-shell" style={{ maxWidth: '540px' }}>
        <div className="v2p-rotary-topbar">
          <div className="v2p-rotary-brand">
            <span className="v2p-rotary-eyebrow">Preferences &amp; Accessibility</span>
            <h2 className="v2p-rotary-heading">Settings</h2>
          </div>
          <button type="button" onClick={onClose} className="v2p-rotary-close" aria-label="Close settings">
            ×
          </button>
        </div>

        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '12px', overflowY: 'auto' }}>
          <div style={{ background: '#ffffff', border: '1.5px solid #171717', borderRadius: '10px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <label className="rpg-check-row">
              <input type="checkbox" checked={Boolean(settings.nightMode)} onChange={(e) => setF('nightMode', e.target.checked)} />
              <span>Moonlit Night Mode (Full-Moon Sky, Island Lights &amp; Boat Beacons)</span>
            </label>
            <label className="rpg-check-row">
              <input type="checkbox" checked={settings.highContrast} onChange={(e) => setF('highContrast', e.target.checked)} />
              <span>High Contrast UI Borders</span>
            </label>
            <label className="rpg-check-row">
              <input type="checkbox" checked={settings.reducedMotion} onChange={(e) => setF('reducedMotion', e.target.checked)} />
              <span>Reduced Motion (disables bloom &amp; intense jetpack glow)</span>
            </label>
            <label className="rpg-check-row">
              <input type="checkbox" checked={settings.captionsEnabled} onChange={(e) => setF('captionsEnabled', e.target.checked)} />
              <span>Sound Cue Captions</span>
            </label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', fontWeight: 800 }}>Text Size:</span>
              {(['normal', 'large'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setF('textScale', sz)}
                  className={`v2p-filter-pill${settings.textScale === sz ? ' is-active' : ''}`}
                >
                  {sz === 'normal' ? 'Standard' : 'Large'}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '12px', fontWeight: 800 }}>Quality:</span>
              {(['low', 'medium', 'high'] as PocketQualityPreset[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setF('qualityPreset', q)}
                  className={`v2p-filter-pill${settings.qualityPreset === q ? ' is-active' : ''}`}
                  style={{ textTransform: 'capitalize' }}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div style={{ background: '#ffffff', border: '1.5px solid #171717', borderRadius: '10px', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <strong style={{ fontSize: '12px', color: '#171717' }}>Player Skin (64×64 Minecraft Dual-Layer)</strong>
              {skinUrl && (
                <button
                  type="button"
                  onClick={() => onChangeSkinUrl?.(createDefaultSkinDataUrl())}
                  className="v2p-filter-pill"
                >
                  Reset Default
                </button>
              )}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <img
                src={skinUrl || createDefaultSkinDataUrl()}
                alt="Active 64x64 player skin texture"
                style={{
                  width: 56,
                  height: 56,
                  imageRendering: 'pixelated',
                  border: '1.5px solid #171717',
                  borderRadius: '6px',
                  background: '#eef2f6',
                }}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', flex: 1 }}>
                <label className="v2p-section-tab" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}>
                  Upload 64×64 PNG
                  <input
                    type="file"
                    accept="image/png"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') onChangeSkinUrl?.(reader.result);
                      };
                      reader.readAsDataURL(f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  className="v2p-section-tab"
                  onClick={() => triggerDownload(skinUrl || createDefaultSkinDataUrl(), 'portfolio_v3_skin_64x64.png')}
                >
                  Save Skin PNG
                </button>
                <button
                  type="button"
                  className="v2p-section-tab"
                  onClick={() => triggerDownload(createBlankUvTemplateDataUrl(), 'minecraft_64x64_uv_template.png')}
                >
                  64×64 UV Template
                </button>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12px' }}>
              {(['hat', 'jacket', 'sleeves', 'pants'] as const).map((layerKey) => (
                <label key={layerKey} className="rpg-check-row" style={{ gap: '4px' }}>
                  <input
                    type="checkbox"
                    checked={ov[layerKey]}
                    onChange={(e) => onChangeSkinOverlay?.({ ...ov, [layerKey]: e.target.checked })}
                  />
                  <span style={{ textTransform: 'capitalize' }}>3D {layerKey}</span>
                </label>
              ))}
            </div>
            <button
              type="button"
              className="v2p-filter-pill"
              style={{ alignSelf: 'flex-start' }}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(AI_MINECRAFT_SKIN_PROMPT);
                  setPromptCopied(true);
                  window.setTimeout(() => setPromptCopied(false), 1800);
                } catch {
                  setPromptCopied(false);
                }
              }}
            >
              {promptCopied ? 'Copied AI Skin Prompt!' : 'Copy AI 64×64 Skin Generation Prompt'}
            </button>
          </div>

          <div style={{ fontSize: '11px', lineHeight: 1.5, color: '#555555', background: '#f7f7f7', border: '1px solid #e5e5e5', borderRadius: '8px', padding: '10px 12px' }}>
            <strong style={{ color: '#171717', display: 'block', marginBottom: '3px' }}>Audio &amp; Model Attributions</strong>
            <span>
              Outdoor garden, birds, stream &amp; duck ambient recordings under the{' '}
              <strong>Pixabay Content License</strong> (alex_jauk, baranova_n, farshad_hamzavi, loswin23).
              American Robin rig by Soltorch Games Inc.; Low Poly Nature Pack by Flojuhu.
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'space-between' }}>
            <button type="button" onClick={() => onChange(DEFAULT_POCKET_SETTINGS)} className="v2p-section-tab">
              Restore Defaults
            </button>
            <button
              type="button"
              onClick={() => {
                onResetSave();
                onClose();
              }}
              className="v2p-section-tab"
              style={{ background: '#ffd6d6', borderColor: '#171717', color: '#171717' }}
            >
              Reset Visited Islands
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
