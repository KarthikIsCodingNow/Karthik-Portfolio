import '@fontsource/archivo-black/400.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import './styles/v3.css';

import React, { useEffect, useMemo, useState } from 'react';
import { usePortfolioData } from '../lib/usePortfolioData';
import type { CertificateItem, ProjectItem } from '../lib/types';
import { DiarySketchCanvas } from './components/DiarySketchCanvas';
import { HeroAsciiMotif } from './components/HeroAsciiMotif';
import { ScrambleText } from './components/ScrambleText';
import { Win98IntroLoader } from './components/Win98IntroLoader';
import {
  PIXEL_CURSOR_STYLES,
  Win98ComputerIcon,
  Win98FolderIcon,
  Win98HourglassIcon,
  Win98MailIcon,
  Win98NotepadIcon,
  Win98PaintIcon,
  Win98SealIcon,
} from './components/Win98PixelIcons';

const ASCII_STAMP_FRAMES = [
  `  .--.\n |o_o |\n |:_/ |\n//   \\ \\\n(|     | )\n/'\\_   _/\`\\\n\\___)=(___/`,
  `  .--.\n |O_o |\n |:_/ |\n//   \\ \\\n(|  *  | )\n/'\\_   _/\`\\\n\\___)=(___/`,
  `  .--.\n |o_O |\n |:_/ |\n//   \\ \\\n(|  +  | )\n/'\\_   _/\`\\\n\\___)=(___/`,
  `  .--.\n |^_^ |\n |:_/ |\n//   \\ \\\n(|  ♥  | )\n/'\\_   _/\`\\\n\\___)=(___/`,
];

const SECTION_IDS = ['v3-hero', 'v3-diary', 'v3-projects', 'v3-sketch', 'v3-credentials', 'v3-contact'];

export const V3App: React.FC = () => {
  const { data, loading, customization } = usePortfolioData();
  const [introDone, setIntroDone] = useState(false);
  const [desktopTab, setDesktopTab] = useState<'bio' | 'academics' | 'system'>('bio');
  const [certFilter, setCertFilter] = useState<'all' | 'certificate' | 'badge'>('all');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null);
  const [asciiFrame, setAsciiFrame] = useState(0);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [cursorHint, setCursorHint] = useState<{ label: string; x: number; y: number } | null>(null);

  const profile = data?.profile ?? null;
  const projects = data?.projects ?? [];
  const certificates = data?.certificates ?? [];
  const cgpaHistory = data?.cgpaHistory ?? [];

  const email = profile?.email || 'karthikeyaganugula@gmail.com';
  const fullName = profile?.full_name || 'Karthikeya Ganugula';
  const [firstName, ...restNames] = fullName.split(' ');
  const lastName = restNames.join(' ') || 'Ganugula';

  // Animated ASCII stamp loop (TommyCash style 300ms frame cycle)
  useEffect(() => {
    const id = window.setInterval(() => {
      setAsciiFrame((f) => (f + 1) % ASCII_STAMP_FRAMES.length);
    }, 340);
    return () => window.clearInterval(id);
  }, []);

  // Bierman-style keyboard ArrowUp / ArrowDown section navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedProject || selectedCert) {
        if (e.key === 'Escape') {
          setSelectedProject(null);
          setSelectedCert(null);
        }
        return;
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;

      e.preventDefault();
      const scrollY = window.scrollY + window.innerHeight * 0.3;
      let currentIdx = 0;
      SECTION_IDS.forEach((id, idx) => {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollY) currentIdx = idx;
      });
      const nextIdx =
        e.key === 'ArrowDown'
          ? Math.min(SECTION_IDS.length - 1, currentIdx + 1)
          : Math.max(0, currentIdx - 1);
      const target = document.getElementById(SECTION_IDS[nextIdx]!);
      if (target) target.scrollIntoView({ behavior: 'smooth' });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedProject, selectedCert]);

  // Custom floating cursor action badge listener
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const target = (e.target as HTMLElement | null)?.closest('[data-cursor-hint]') as HTMLElement | null;
      const label = target?.getAttribute('data-cursor-hint');
      if (label) {
        setCursorHint({ label, x: e.clientX + 16, y: e.clientY + 16 });
      } else {
        setCursorHint(null);
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const filteredCerts = useMemo(() => {
    if (certFilter === 'all') return certificates;
    return certificates.filter((c) => c.kind === certFilter);
  }, [certificates, certFilter]);

  const footerDots = useMemo(() => '.'.repeat(9500), []);

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopyEmail = () => {
    navigator.clipboard?.writeText(email).catch(() => {});
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  const portraitUrl = customization?.assets?.portraitUrl || '';

  return (
    <div className="v3-root" style={PIXEL_CURSOR_STYLES}>
      {!introDone && (
        <Win98IntroLoader ready={!loading} onComplete={() => setIntroDone(true)} />
      )}

      {cursorHint && (
        <div
          className="v3-action-badge"
          style={{ left: `${cursorHint.x}px`, top: `${cursorHint.y}px` }}
        >
          {cursorHint.label}
        </div>
      )}

      {/* Bierman-style floating corner navigation with Win98 pixel icons & scramble hover */}
      <nav className="v3-top-nav" aria-label="Primary sections">
        <a
          href="#v3-diary"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('v3-diary');
          }}
          className="v3-nav-pill"
          data-cursor-hint="OPEN DIARY"
        >
          <Win98NotepadIcon size={15} />
          <ScrambleText text="// DIARY" />
        </a>
        <a
          href="#v3-projects"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('v3-projects');
          }}
          className="v3-nav-pill"
          data-cursor-hint="VIEW ARCHIVE"
        >
          <Win98FolderIcon size={15} />
          <ScrambleText text={`// WORK (${projects.length})`} />
        </a>
        <a
          href="#v3-sketch"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('v3-sketch');
          }}
          className="v3-nav-pill"
          data-cursor-hint="DRAW PAD"
        >
          <Win98PaintIcon size={15} />
          <ScrambleText text="// SKETCH" />
        </a>
        <a
          href="#v3-credentials"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('v3-credentials');
          }}
          className="v3-nav-pill"
          data-cursor-hint="INSPECT SEALS"
        >
          <Win98SealIcon size={15} />
          <ScrambleText text={`// CERTS (${certificates.length})`} />
        </a>
        <a
          href="/?preview=v2"
          className="v3-nav-pill"
          style={{ background: '#fff380' }}
          data-cursor-hint="SWITCH TO V2"
        >
          <Win98HourglassIcon size={15} animate={false} />
          <ScrambleText text="// V2" />
        </a>
      </nav>

      {/* Main Content Sheet (scrolls over the fixed Bierman reveal footer) */}
      <main className="v3-main-sheet">
        {/* 1. BIERMAN HERO: Edge-cropped Display Type + Mouse-Tracking 3D ASCII Motif */}
        <section id="v3-hero" className="v3-hero">
          <h1 className="v3-corner-title top-left">{firstName.toUpperCase()}</h1>
          <h2 className="v3-corner-title bottom-right">{lastName.toUpperCase()}</h2>

          <div
            style={{
              position: 'relative',
              zIndex: 2,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <HeroAsciiMotif />
          </div>

          <div
            style={{
              position: 'absolute',
              bottom: '24px',
              left: '24px',
              zIndex: 5,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            <button
              type="button"
              onClick={() => scrollTo('v3-diary')}
              className="v3-scroll-pill"
              style={{ position: 'static' }}
              data-cursor-hint="SCROLL DOWN"
            >
              <span className="v3-scroll-mouse">
                <span className="v3-scroll-wheel" />
              </span>
              <ScrambleText text="OPEN_DIARY.EXE" />
            </button>
            <span
              className="v3-mono"
              style={{
                background: 'rgba(238, 238, 238, 0.94)',
                border: '1px solid #151515',
                padding: '5px 10px',
                fontSize: '10px',
                letterSpacing: '0.07em',
              }}
            >
              MOVE CURSOR TO TILT ASCII • ↑ / ↓ SECTIONS
            </span>
          </div>
        </section>

        <hr className="v3-hr" />

        {/* 2. TOMMYCASH DIGITAL DIARY + WIN98 DESKTOP WINDOW */}
        <section id="v3-diary" className="v3-section">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: '12px',
              marginBottom: '28px',
            }}
          >
            <div>
              <span className="v3-tag">( 01 ) DIGITAL DIARY &amp; DESKTOP LOG</span>
              <h2
                className="v3-display"
                style={{ fontSize: 'clamp(30px, 4.5vw, 54px)', margin: '6px 0 0', lineHeight: 0.95 }}
              >
                FIELD NOTES &amp; SYSTEM
              </h2>
            </div>
            <span className="v3-sticker-wiggle">ENTRY #03 // LIVE DB</span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '28px',
              alignItems: 'start',
            }}
          >
            {/* Left: Taped Portrait Scrapbook + Post-it Note */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div
                style={{
                  position: 'relative',
                  background: '#ffffff',
                  border: '1px solid #151515',
                  padding: '14px 14px 20px',
                  boxShadow: '6px 6px 0 #151515',
                }}
              >
                <span className="v3-tape" />
                {portraitUrl ? (
                  <img
                    src={portraitUrl}
                    alt={fullName}
                    style={{
                      width: '100%',
                      maxHeight: '300px',
                      objectFit: 'cover',
                      border: '1px solid #151515',
                      display: 'block',
                    }}
                  />
                ) : (
                  <div
                    className="v3-mono"
                    style={{
                      height: '220px',
                      background: '#f3f1ec',
                      border: '1px dashed #151515',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '12px',
                    }}
                  >
                    [ PORTRAIT SNAPSHOT ]
                  </div>
                )}
                <div
                  className="v3-mono"
                  style={{
                    marginTop: '12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '11px',
                  }}
                >
                  <span>FIG. A — {fullName.toUpperCase()}</span>
                  <span>{profile?.location || 'INDIA'}</span>
                </div>
              </div>

              <div className="v3-sticky-note">
                <span className="v3-tape" />
                <strong>NOTE_TO_SELF.TXT:</strong>{' '}
                {profile?.objective ||
                  'Building full-stack web platforms, computer vision pipelines, and tactile interactive interfaces.'}
              </div>
            </div>

            {/* Right: Interactive Win98 Portfolio Explorer Window */}
            <div className="v3-win98-box" style={{ padding: '4px' }}>
              <div
                className="v3-mono"
                style={{
                  background: '#000080',
                  color: '#ffffff',
                  padding: '5px 8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <Win98ComputerIcon size={15} />
                  C:\KARTHIKEYA\PORTFOLIO_V3\EXPLORER.EXE
                </span>
                <span>[ _ ] [ □ ] [ × ]</span>
              </div>

              {/* Win98 Pixel Tab Strip */}
              <div style={{ display: 'flex', gap: '6px', padding: '10px 10px 6px' }}>
                <button
                  type="button"
                  className={`v3-win98-btn ${desktopTab === 'bio' ? 'is-active' : ''}`}
                  onClick={() => setDesktopTab('bio')}
                >
                  <Win98NotepadIcon size={14} />
                  README.TXT
                </button>
                <button
                  type="button"
                  className={`v3-win98-btn ${desktopTab === 'academics' ? 'is-active' : ''}`}
                  onClick={() => setDesktopTab('academics')}
                >
                  <Win98FolderIcon size={14} />
                  CGPA.LOG ({cgpaHistory.length})
                </button>
                <button
                  type="button"
                  className={`v3-win98-btn ${desktopTab === 'system' ? 'is-active' : ''}`}
                  onClick={() => setDesktopTab('system')}
                >
                  <Win98SealIcon size={14} />
                  SYSTEM.INI
                </button>
              </div>

              <div
                className="v3-win98-inset v3-mono"
                style={{ margin: '0 8px 8px', padding: '16px', fontSize: '12px', minHeight: '260px' }}
              >
                {desktopTab === 'bio' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div>
                      <strong>NAME:</strong> {fullName}
                    </div>
                    <div>
                      <strong>DEGREE:</strong> {profile?.degree || 'B.Tech Computer Science'} @{' '}
                      {profile?.institution || 'SRM'}
                    </div>
                    <div>
                      <strong>STATUS:</strong> {profile?.availability_status || 'Open to Opportunities'}
                    </div>
                    <div>
                      <strong>CGPA:</strong>{' '}
                      {profile?.current_cgpa ?? '—'} / {profile?.cgpa_scale ?? 10} (
                      {profile?.current_semester || 'Current'})
                    </div>
                    <hr style={{ border: 0, borderTop: '1px dashed #999' }} />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
                      <a href="/resume" className="v3-win98-btn" style={{ textDecoration: 'none' }}>
                        OPEN_RESUME.PDF ↗
                      </a>
                      <button type="button" className="v3-win98-btn" onClick={handleCopyEmail}>
                        {copiedEmail ? 'COPIED EMAIL ✓' : 'COPY_EMAIL.TXT'}
                      </button>
                    </div>
                  </div>
                )}

                {desktopTab === 'academics' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontWeight: 700, borderBottom: '1px solid #000', paddingBottom: '4px' }}>
                      SEMESTER TRANSCRIPT FEED
                    </div>
                    {cgpaHistory.length === 0 ? (
                      <div>No semester entries loaded yet.</div>
                    ) : (
                      cgpaHistory.map((sem) => (
                        <div
                          key={sem.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            borderBottom: '1px dotted #bbbbbb',
                            paddingBottom: '4px',
                          }}
                        >
                          <span>{sem.semester_label}</span>
                          <span>
                            SGPA {sem.sgpa} | CGPA {sem.cgpa}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {desktopTab === 'system' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div>BACKEND: Neon Postgres + Express API (/data/portfolio.json)</div>
                    <div>LIVE PROJECTS INDEXED: {projects.length}</div>
                    <div>LIVE CREDENTIALS INDEXED: {certificates.length}</div>
                    <div>PREVIEW MODE: V3 LOCALHOST PROTOTYPE (?preview=v3)</div>
                    <pre
                      style={{
                        margin: '8px 0 0',
                        padding: '10px',
                        background: '#151515',
                        color: '#efb3ca',
                        fontSize: '11px',
                        lineHeight: 1.15,
                        display: 'inline-block',
                      }}
                    >
                      {ASCII_STAMP_FRAMES[asciiFrame]}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <hr className="v3-hr" />

        {/* 3. SELECTED WORK: TOMMYCASH 2x2 LEAD + ARCHIVAL ROUNDED CARDS */}
        <section id="v3-projects" className="v3-section">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: '12px',
              marginBottom: '28px',
            }}
          >
            <div>
              <span className="v3-tag">( 02 ) SELECTED RELEASES &amp; SYSTEMS</span>
              <h2
                className="v3-display"
                style={{ fontSize: 'clamp(30px, 4.5vw, 54px)', margin: '6px 0 0', lineHeight: 0.95 }}
              >
                PROJECT SCRAPBOOK
              </h2>
            </div>
            <div className="v3-sticky-note is-pink" style={{ padding: '8px 12px' }}>
              CLICK ANY RELEASE CARD TO INSPECT SPEC
            </div>
          </div>

          <div className="v3-project-grid">
            {projects.map((proj, idx) => {
              const isLead = idx === 0;
              const imgUrl = proj.image_name ? `/media/projects/${proj.image_name}` : '';
              return (
                <article
                  key={proj.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedProject(proj)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedProject(proj);
                    }
                  }}
                  className={`v3-project-card ${isLead ? 'is-lead' : ''}`}
                  data-cursor-hint="OPEN PROJECT"
                >
                  <div
                    style={{
                      position: 'relative',
                      height: isLead ? '260px' : '155px',
                      overflow: 'hidden',
                      borderBottom: '1px solid #151515',
                      background: '#e4e0d8',
                    }}
                  >
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={proj.title}
                        loading="lazy"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          display: 'block',
                        }}
                      />
                    ) : (
                      <div
                        className="v3-mono"
                        style={{
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '11px',
                        }}
                      >
                        [ NO PREVIEW ]
                      </div>
                    )}
                    <span
                      className="v3-mono"
                      style={{
                        position: 'absolute',
                        top: '10px',
                        left: '10px',
                        background: '#ffffff',
                        border: '1px solid #151515',
                        padding: '2px 7px',
                        fontSize: '10px',
                        fontWeight: 700,
                      }}
                    >
                      ( {String(idx + 1).padStart(2, '0')} )
                    </span>
                    {isLead && (
                      <span
                        className="v3-sticker-wiggle"
                        style={{ position: 'absolute', top: '10px', right: '12px' }}
                      >
                        LEAD!
                      </span>
                    )}
                  </div>

                  <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                    <div
                      className="v3-mono"
                      style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: '#5f5f5f' }}
                    >
                      <span>{proj.category || 'SYSTEM'}</span>
                      <span>{proj.period}</span>
                    </div>
                    <h3 style={{ margin: 0, fontSize: isLead ? '22px' : '15px', lineHeight: 1.2 }}>
                      {proj.title}
                    </h3>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '12px',
                        color: '#444444',
                        lineHeight: 1.45,
                        display: '-webkit-box',
                        WebkitLineClamp: isLead ? 4 : 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {proj.summary}
                    </p>
                    <div
                      className="v3-mono"
                      style={{ marginTop: 'auto', paddingTop: '6px', fontSize: '10px', color: '#151515' }}
                    >
                      {proj.metric ? `[ ${proj.metric} ]` : '[ VIEW DETAILS ]'}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <hr className="v3-hr" />

        {/* 4. TOMMYCASH INTERACTIVE CONNECT-THE-DOTS SKETCHBOOK */}
        <section id="v3-sketch" className="v3-section">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '24px',
            }}
          >
            <div style={{ flex: '1 1 280px', maxWidth: '420px' }}>
              <span className="v3-tag">( 03 ) INTERACTIVE DIARY CANVAS</span>
              <h2
                className="v3-display"
                style={{ fontSize: 'clamp(28px, 4vw, 48px)', margin: '6px 0 14px', lineHeight: 0.95 }}
              >
                CONNECT THE DOTS
              </h2>
              <div className="v3-sticky-note">
                <span className="v3-tape" />
                CHECK!!! Connect dots 1 → 17 to trace &ldquo;KG&rdquo; or sketch your own note directly in the Win98 paint frame.{' '}
                <strong>DOUBLE-CLICK TO ERASE!</strong>
              </div>
            </div>

            <div style={{ flex: '2 1 420px', display: 'flex', justifyContent: 'flex-end' }}>
              <DiarySketchCanvas />
            </div>
          </div>
        </section>

        <hr className="v3-hr" />

        {/* 5. CREDENTIALS ARCHIVE LEDGER (LIVE CERTIFICATES + BADGES FROM NEON DB) */}
        <section id="v3-credentials" className="v3-section">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '14px',
              marginBottom: '22px',
            }}
          >
            <div>
              <span className="v3-tag">( 04 ) VERIFIED CERTIFICATES &amp; BADGES</span>
              <h2
                className="v3-display"
                style={{ fontSize: 'clamp(28px, 4vw, 48px)', margin: '6px 0 0', lineHeight: 0.95 }}
              >
                CREDENTIALS LEDGER ({filteredCerts.length})
              </h2>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {(['all', 'certificate', 'badge'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className={`v3-win98-btn ${certFilter === kind ? 'is-active' : ''}`}
                  onClick={() => setCertFilter(kind)}
                >
                  <Win98SealIcon size={14} />
                  {kind.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: '14px',
            }}
          >
            {filteredCerts.map((cert, idx) => (
              <button
                key={cert.id}
                type="button"
                onClick={() => setSelectedCert(cert)}
                data-cursor-hint="VIEW CERT"
                style={{
                  textAlign: 'left',
                  background: '#ffffff',
                  border: '1px solid #151515',
                  padding: '12px',
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'center',
                  boxShadow: '3px 3px 0 #151515',
                }}
              >
                {cert.logo_name ? (
                  <img
                    src={`/media/logos/${cert.logo_name}`}
                    alt={cert.title}
                    loading="lazy"
                    style={{
                      width: '68px',
                      height: '48px',
                      objectFit: 'cover',
                      border: '1px solid #151515',
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: '68px',
                      height: '48px',
                      border: '1px solid #151515',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Win98SealIcon size={24} />
                  </div>
                )}
                <div style={{ minWidth: 0 }}>
                  <div className="v3-mono" style={{ fontSize: '10px', color: '#5f5f5f' }}>
                    ({String(idx + 1).padStart(2, '0')}) {cert.issuer} • {cert.issued_date}
                  </div>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 700,
                      color: '#151515',
                      marginTop: '3px',
                      lineHeight: 1.25,
                    }}
                  >
                    {cert.title}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      {/* Spacer for Bierman-style reveal-from-behind fixed footer */}
      <div id="v3-contact" className="v3-footer-spacer" />

      <footer className="v3-footer">
        <div className="v3-footer-dots" aria-hidden="true">
          {footerDots}
        </div>

        <div
          onClick={handleCopyEmail}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleCopyEmail();
          }}
          data-cursor-hint={copiedEmail ? 'COPIED!' : 'COPY EMAIL'}
          style={{ overflow: 'hidden', width: '100%' }}
        >
          <div className="v3-marquee-wrap">
            <span className="v3-marquee-item">{email}</span>
            <span className="v3-marquee-item">{email}</span>
            <span className="v3-marquee-item">{email}</span>
            <span className="v3-marquee-item">{email}</span>
          </div>
        </div>

        <div
          style={{
            maxWidth: '1320px',
            width: '100%',
            margin: '0 auto',
            padding: '0 28px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div className="v3-mono" style={{ fontSize: '12px', background: '#fafafa', padding: '4px 8px', border: '1px solid #151515' }}>
            © {new Date().getFullYear()} {fullName} • V3 LOCAL PROTOTYPE
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <a href="/resume" className="v3-win98-btn" style={{ textDecoration: 'none' }}>
              <Win98NotepadIcon size={14} />
              RESUME
            </a>
            <button type="button" className="v3-win98-btn" onClick={handleCopyEmail}>
              <Win98MailIcon size={14} />
              {copiedEmail ? 'COPIED ✓' : 'COPY EMAIL'}
            </button>
            <button
              type="button"
              className="v3-win98-btn"
              onClick={() => scrollTo('v3-hero')}
              data-cursor-hint="SCROLL TO TOP"
            >
              ↑ TOP
            </button>
          </div>
        </div>
      </footer>

      {/* Win98 Project Inspector Modal */}
      {selectedProject && (
        <div
          onClick={() => setSelectedProject(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99995,
            background: 'rgba(21, 21, 21, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            className="v3-win98-box"
            onClick={(e) => e.stopPropagation()}
            style={{ width: 'min(640px, 100%)', padding: '4px' }}
          >
            <div
              className="v3-mono"
              style={{
                background: '#000080',
                color: '#fff',
                padding: '5px 8px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              <span>PROJECT_SPEC.EXE — {selectedProject.title}</span>
              <button
                type="button"
                className="v3-win98-btn"
                style={{ padding: '1px 7px' }}
                onClick={() => setSelectedProject(null)}
              >
                ×
              </button>
            </div>
            <div className="v3-win98-inset" style={{ margin: '6px', padding: '16px' }}>
              {selectedProject.image_name && (
                <img
                  src={`/media/projects/${selectedProject.image_name}`}
                  alt={selectedProject.title}
                  style={{
                    width: '100%',
                    maxHeight: '260px',
                    objectFit: 'cover',
                    border: '1px solid #151515',
                    marginBottom: '14px',
                  }}
                />
              )}
              <div className="v3-mono" style={{ fontSize: '11px', color: '#5f5f5f' }}>
                {selectedProject.category} • {selectedProject.period}
              </div>
              <h3 style={{ margin: '6px 0 8px', fontSize: '20px' }}>{selectedProject.title}</h3>
              <p style={{ margin: '0 0 12px', fontSize: '13px', lineHeight: 1.5 }}>
                {selectedProject.summary}
              </p>
              {selectedProject.stack && (
                <div className="v3-mono" style={{ fontSize: '11px', marginBottom: '14px' }}>
                  <strong>STACK:</strong> {selectedProject.stack}
                </div>
              )}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {selectedProject.repo_url && (
                  <a
                    href={selectedProject.repo_url}
                    target="_blank"
                    rel="noreferrer"
                    className="v3-win98-btn"
                    style={{ textDecoration: 'none' }}
                  >
                    OPEN REPOSITORY ↗
                  </a>
                )}
                <button
                  type="button"
                  className="v3-win98-btn"
                  onClick={() => setSelectedProject(null)}
                >
                  CLOSE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Win98 Certificate Inspector Modal */}
      {selectedCert && (
        <div
          onClick={() => setSelectedCert(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99995,
            background: 'rgba(21, 21, 21, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            className="v3-win98-box"
            onClick={(e) => e.stopPropagation()}
            style={{ width: 'min(640px, 100%)', padding: '4px' }}
          >
            <div
              className="v3-mono"
              style={{
                background: '#000080',
                color: '#fff',
                padding: '5px 8px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '11px',
                fontWeight: 700,
              }}
            >
              <span>CREDENTIAL_VIEW.EXE — {selectedCert.issuer}</span>
              <button
                type="button"
                className="v3-win98-btn"
                style={{ padding: '1px 7px' }}
                onClick={() => setSelectedCert(null)}
              >
                ×
              </button>
            </div>
            <div className="v3-win98-inset" style={{ margin: '6px', padding: '16px' }}>
              {selectedCert.logo_name && (
                <img
                  src={`/media/logos/${selectedCert.logo_name}`}
                  alt={selectedCert.title}
                  style={{
                    width: '100%',
                    maxHeight: '300px',
                    objectFit: 'contain',
                    background: '#f3f1ec',
                    border: '1px solid #151515',
                    marginBottom: '14px',
                  }}
                />
              )}
              <div className="v3-mono" style={{ fontSize: '11px', color: '#5f5f5f' }}>
                {selectedCert.kind.toUpperCase()} • {selectedCert.issuer} • {selectedCert.issued_date}
              </div>
              <h3 style={{ margin: '6px 0 8px', fontSize: '20px' }}>{selectedCert.title}</h3>
              {selectedCert.description && (
                <p style={{ margin: '0 0 12px', fontSize: '13px', lineHeight: 1.5 }}>
                  {selectedCert.description}
                </p>
              )}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {selectedCert.file_name && (
                  <a
                    href={`/media/certificates/${selectedCert.file_name}`}
                    target="_blank"
                    rel="noreferrer"
                    className="v3-win98-btn"
                    style={{ textDecoration: 'none' }}
                  >
                    OPEN PDF ↗
                  </a>
                )}
                {selectedCert.credential_url && (
                  <a
                    href={selectedCert.credential_url}
                    target="_blank"
                    rel="noreferrer"
                    className="v3-win98-btn"
                    style={{ textDecoration: 'none' }}
                  >
                    VERIFY CREDENTIAL ↗
                  </a>
                )}
                <button
                  type="button"
                  className="v3-win98-btn"
                  onClick={() => setSelectedCert(null)}
                >
                  CLOSE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default V3App;
