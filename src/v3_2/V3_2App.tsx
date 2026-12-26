import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/space-mono/400.css';
import '@fontsource/space-mono/700.css';
import './styles/ascii.css';

import React, { useEffect, useMemo, useState } from 'react';
import { usePortfolioData } from '../lib/usePortfolioData';
import type { CertificateItem, ProjectItem } from '../lib/types';
import { ScrambleText } from '../v3_1/components/ScrambleText';
import { AsciiBootIntro } from './components/AsciiBootIntro';
import { AsciiDrawPad } from './components/AsciiDrawPad';
import { AsciiImage } from './components/AsciiImage';
import { HeroAsciiMotif } from './components/HeroAsciiMotif';

const CORNER_TOP_LEFT = [
  ' _  __    _    ____  _____ _   _ ___ _  _______ __   __ _    ',
  '| |/ /   / \\  |  _ \\|_   _| | | |_ _| |/ / ____|\\ \\ / // \\   ',
  "| ' /   / _ \\ | |_) | | | | |_| || || ' /|  _|   \\ V // _ \\  ",
  '| . \\  / ___ \\|  _ <  | | |  _  || || . \\| |___   | |/ ___ \\ ',
  '|_|\\_\\/_/   \\_\\_| \\_\\ |_| |_| |_|___|_|\\_\\_____|  |_/_/   \\_\\',
].join('\n');

const CORNER_BOTTOM_RIGHT = [
  '  ____    _    _   _ _   _  ____ _   _ _        _    ',
  ' / ___|  / \\  | \\ | | | | |/ ___| | | | |      / \\   ',
  '| |  _  / _ \\ |  \\| | | | | |  _| | | | |     / _ \\  ',
  '| |_| |/ ___ \\| |\\  | |_| | |_| | |_| | |___ / ___ \\ ',
  ' \\____/_/   \\_\\_| \\_|\\___/ \\____|\\___/|_____/_/   \\_\\',
].join('\n');

const ASCII_TUX_FRAMES = [
  `  .--.\n |o_o |\n |:_/ |\n//   \\ \\\n(|     | )\n/'\\_   _/\`\\\n\\___)=(___/`,
  `  .--.\n |O_o |\n |:_/ |\n//   \\ \\\n(|  *  | )\n/'\\_   _/\`\\\n\\___)=(___/`,
  `  .--.\n |o_O |\n |:_/ |\n//   \\ \\\n(|  +  | )\n/'\\_   _/\`\\\n\\___)=(___/`,
  `  .--.\n |^_- |\n |:_/ |\n//   \\ \\\n(|  @  | )\n/'\\_   _/\`\\\n\\___)=(___/`,
];

const SECTION_IDS = ['a-hero', 'a-diary', 'a-projects', 'a-sketch', 'a-credentials', 'a-contact'];

export const V3_2App: React.FC = () => {
  const { data, loading, customization } = usePortfolioData();
  const [bootDone, setBootDone] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [tab, setTab] = useState<'bio' | 'cgpa' | 'sys'>('bio');
  const [certFilter, setCertFilter] = useState<'all' | 'certificate' | 'badge'>('all');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [selectedCert, setSelectedCert] = useState<CertificateItem | null>(null);
  const [modalShowAscii, setModalShowAscii] = useState(false);
  const [tuxFrame, setTuxFrame] = useState(0);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const profile = data?.profile ?? null;
  const projects = data?.projects ?? [];
  const certificates = data?.certificates ?? [];
  const cgpaHistory = data?.cgpaHistory ?? [];

  const email = profile?.email || 'karthikeyaganugula@gmail.com';
  const fullName = profile?.full_name || 'Karthikeya Ganugula';
  const portraitUrl = customization?.assets?.portraitUrl || '';

  useEffect(() => {
    const id = window.setInterval(() => {
      setTuxFrame((f) => (f + 1) % ASCII_TUX_FRAMES.length);
    }, 340);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (selectedProject || selectedCert) {
        if (e.key === 'Escape') {
          setSelectedProject(null);
          setSelectedCert(null);
        }
        return;
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      e.preventDefault();
      const y = window.scrollY + window.innerHeight * 0.3;
      let idx = 0;
      SECTION_IDS.forEach((id, i) => {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= y) idx = i;
      });
      const next =
        e.key === 'ArrowDown'
          ? Math.min(SECTION_IDS.length - 1, idx + 1)
          : Math.max(0, idx - 1);
      document.getElementById(SECTION_IDS[next]!)?.scrollIntoView({ behavior: 'smooth' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedProject, selectedCert]);

  const filteredCerts = useMemo(() => {
    if (certFilter === 'all') return certificates;
    return certificates.filter((c) => c.kind === certFilter);
  }, [certificates, certFilter]);

  const footerDots = useMemo(() => '.: '.repeat(3500), []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopyEmail = () => {
    navigator.clipboard?.writeText(email).catch(() => {});
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  const asciiBar = (val: number, scale = 10) => {
    const filled = Math.max(0, Math.min(10, Math.round((val / scale) * 10)));
    return `[${'#'.repeat(filled)}${'-'.repeat(10 - filled)}]`;
  };

  return (
    <div className="ascii-root" data-ascii-theme={darkMode ? 'dark' : 'light'}>
      {!bootDone && <AsciiBootIntro ready={!loading} onComplete={() => setBootDone(true)} />}

      {/* Top-right ASCII Nav Strip */}
      <nav className="ascii-top-nav" aria-label="ASCII portfolio sections">
        <a
          href="#a-diary"
          className="ascii-btn"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('a-diary');
          }}
        >
          <ScrambleText text="[01:DIARY]" />
        </a>
        <a
          href="#a-projects"
          className="ascii-btn"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('a-projects');
          }}
        >
          <ScrambleText text={`[02:WORK(${projects.length})]`} />
        </a>
        <a
          href="#a-sketch"
          className="ascii-btn"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('a-sketch');
          }}
        >
          <ScrambleText text="[03:DRAW]" />
        </a>
        <a
          href="#a-credentials"
          className="ascii-btn"
          onClick={(e) => {
            e.preventDefault();
            scrollTo('a-credentials');
          }}
        >
          <ScrambleText text={`[04:CERTS(${certificates.length})]`} />
        </a>
        <button
          type="button"
          className="ascii-btn is-accent"
          onClick={() => setDarkMode((d) => !d)}
        >
          {darkMode ? '[ LIGHT_PAPER ]' : '[ DARK_TERM ]'}
        </button>
        <a href="/?preview=v3.1" className="ascii-btn">
          [ V3.1 ]
        </a>
        <a href="/?preview=v2" className="ascii-btn">
          [ V2 ]
        </a>
      </nav>

      <main className="ascii-main">
        {/* 00: BIERMAN-STYLE ASCII HERO */}
        <section id="a-hero" className="ascii-hero">
          <pre className="ascii-corner-banner top-left" aria-hidden="true">
            {CORNER_TOP_LEFT}
          </pre>
          <pre className="ascii-corner-banner bottom-right" aria-hidden="true">
            {CORNER_BOTTOM_RIGHT}
          </pre>

          <HeroAsciiMotif />

          <div
            style={{
              position: 'absolute',
              bottom: '18px',
              left: '18px',
              zIndex: 5,
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px',
              alignItems: 'center',
            }}
          >
            <button type="button" className="ascii-btn" onClick={() => scrollTo('a-diary')}>
              <ScrambleText text="[ v ] ENTER_DIARY.TXT" />
            </button>
            <span style={{ fontSize: '10px', color: 'var(--a-muted)' }}>
              // ALL IMAGES RENDERED AS ASCII — CLICK ANY IMAGE TO REVEAL
            </span>
          </div>
        </section>

        <hr className="ascii-rule" />

        {/* 01: DIGITAL DIARY & TERMINAL EXPLORER */}
        <section id="a-diary" className="ascii-section">
          <div style={{ marginBottom: '22px' }}>
            <div style={{ fontSize: '11px', color: 'var(--a-muted)' }}>
              ========================================================================
            </div>
            <h2 style={{ margin: '6px 0', fontSize: 'clamp(18px, 2.5vw, 26px)' }}>
              // [01] DIGITAL_DIARY.TXT — FIELD NOTES &amp; SYSTEM LOG
            </h2>
            <div style={{ fontSize: '11px', color: 'var(--a-muted)' }}>
              ========================================================================
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '22px',
              alignItems: 'start',
            }}
          >
            {/* Left: Portrait as interactive ASCII Art (click toggles real photo) + ASCII Sticky Note */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="ascii-box">
                <div className="ascii-box-title">
                  <span>+--[ FIG.A // {fullName.toUpperCase()} ]--+</span>
                  <span>[ CLICK IMAGE TO TOGGLE ]</span>
                </div>
                {portraitUrl ? (
                  <AsciiImage
                    src={portraitUrl}
                    alt={fullName}
                    cols={62}
                    rows={28}
                    darkMode={darkMode}
                    fontSize="7.5px"
                    revealInlineOnClick
                    footerLabel="CLICK TO REVEAL PHOTO"
                  />
                ) : (
                  <pre style={{ margin: 0, fontSize: '11px', padding: '24px', textAlign: 'center' }}>
                    {`+------------------------+\n|  [ PORTRAIT_UNAVAILABLE ] |\n+------------------------+`}
                  </pre>
                )}
              </div>

              <div className="ascii-note">
                <div style={{ fontWeight: 700, marginBottom: '6px' }}>
                  +--- NOTE_TO_SELF.TXT ---+
                </div>
                <div>
                  {profile?.objective ||
                    'Building full-stack platforms, computer vision pipelines, and interactive interfaces.'}
                </div>
              </div>
            </div>

            {/* Right: Pure ASCII Terminal Explorer */}
            <div className="ascii-box">
              <div className="ascii-box-title">
                <span>C:\KARTHIKEYA\PORTFOLIO_V3.2&gt; EXPLORER.EXE</span>
                <span>[ _ ] [ # ] [ X ]</span>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '12px' }}>
                <button
                  type="button"
                  className={`ascii-btn ${tab === 'bio' ? 'is-active' : ''}`}
                  onClick={() => setTab('bio')}
                >
                  [ README.TXT ]
                </button>
                <button
                  type="button"
                  className={`ascii-btn ${tab === 'cgpa' ? 'is-active' : ''}`}
                  onClick={() => setTab('cgpa')}
                >
                  [ CGPA.LOG ({cgpaHistory.length}) ]
                </button>
                <button
                  type="button"
                  className={`ascii-btn ${tab === 'sys' ? 'is-active' : ''}`}
                  onClick={() => setTab('sys')}
                >
                  [ SYSTEM.INI ]
                </button>
              </div>

              <div
                style={{
                  border: '1px dashed var(--a-ink)',
                  background: 'var(--a-bg)',
                  padding: '14px',
                  minHeight: '260px',
                  fontSize: '12px',
                }}
              >
                {tab === 'bio' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div>| NAME.......: {fullName}</div>
                    <div>
                      | DEGREE.....: {profile?.degree || 'B.Tech CSE'} @ {profile?.institution || 'SRM'}
                    </div>
                    <div>| LOCATION...: {profile?.location || 'India'}</div>
                    <div>| STATUS.....: {profile?.availability_status || 'Open to Opportunities'}</div>
                    <div>
                      | CGPA.......: {profile?.current_cgpa ?? '—'} / {profile?.cgpa_scale ?? 10}{' '}
                      ({profile?.current_semester || 'Current'})
                    </div>
                    <div style={{ margin: '6px 0', color: 'var(--a-muted)' }}>
                      ----------------------------------------
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <a href="/resume" className="ascii-btn">
                        [ OPEN_RESUME.PDF ↗ ]
                      </a>
                      <button type="button" className="ascii-btn" onClick={handleCopyEmail}>
                        {copiedEmail ? '[ COPIED ✓ ]' : '[ COPY_EMAIL ]'}
                      </button>
                    </div>
                  </div>
                )}

                {tab === 'cgpa' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div style={{ fontWeight: 700 }}>+-- SEMESTER TRANSCRIPT FEED --+</div>
                    {cgpaHistory.length === 0 ? (
                      <div>No semester records found.</div>
                    ) : (
                      cgpaHistory.map((sem) => (
                        <div key={sem.id} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                          <span style={{ minWidth: '120px' }}>{sem.semester_label}</span>
                          <span>{asciiBar(sem.sgpa, 10)}</span>
                          <span>
                            SGPA {sem.sgpa} | CGPA {sem.cgpa}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {tab === 'sys' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div>| BUILD......: V3.2 (PURE ASCII EDITION)</div>
                    <div>| ROLLBACK...: V3.1 AT ?preview=v3.1</div>
                    <div>| DATABASE...: NEON POSTGRES (/data/portfolio.json)</div>
                    <div>| PROJECTS...: {projects.length} INDEXED</div>
                    <div>| CERTS......: {certificates.length} INDEXED</div>
                    <pre style={{ margin: '8px 0 0', fontSize: '11px', lineHeight: 1.15 }}>
                      {ASCII_TUX_FRAMES[tuxFrame]}
                    </pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <hr className="ascii-rule" />

        {/* 02: PROJECTS AS ASCII ART CARDS (CLICK OPENS REAL IMAGE + DETAILS) */}
        <section id="a-projects" className="ascii-section">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '12px',
              marginBottom: '22px',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', color: 'var(--a-muted)' }}>
                // [02] SELECTED_WORK.DIR — CLICK ANY CARD TO REVEAL REAL IMAGE
              </div>
              <h2 style={{ margin: '6px 0 0', fontSize: 'clamp(18px, 2.5vw, 26px)' }}>
                PROJECT SCRAPBOOK ({projects.length})
              </h2>
            </div>
            <span style={{ fontSize: '11px', border: '1px solid var(--a-ink)', padding: '4px 8px' }}>
              MODE: ASCII_MATRIX → CLICK FOR FULL_RES
            </span>
          </div>

          <div className="ascii-project-grid">
            {projects.map((proj, idx) => {
              const isLead = idx === 0;
              const imgUrl = proj.image_name ? `/media/projects/${proj.image_name}` : '';
              return (
                <article
                  key={proj.id}
                  className={`ascii-project-card ${isLead ? 'is-lead' : ''}`}
                  onClick={() => {
                    setModalShowAscii(false);
                    setSelectedProject(proj);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setModalShowAscii(false);
                      setSelectedProject(proj);
                    }
                  }}
                >
                  <div style={{ padding: '8px 10px 0' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '10px',
                        color: 'var(--a-muted)',
                        marginBottom: '6px',
                      }}
                    >
                      <span>({String(idx + 1).padStart(2, '0')}) {proj.category || 'SYS'}</span>
                      <span>{isLead ? '[*LEAD*]' : proj.period}</span>
                    </div>

                    {imgUrl ? (
                      <AsciiImage
                        src={imgUrl}
                        alt={proj.title}
                        cols={isLead ? 74 : 46}
                        rows={isLead ? 22 : 13}
                        darkMode={darkMode}
                        fontSize={isLead ? '7.5px' : '6.5px'}
                        footerLabel="CLICK → VIEW IMAGE"
                      />
                    ) : (
                      <pre
                        style={{
                          margin: 0,
                          padding: '22px 8px',
                          border: '1px dashed var(--a-ink)',
                          textAlign: 'center',
                          fontSize: '10px',
                          color: 'var(--a-muted)',
                        }}
                      >
                        [ NO SCREENSHOT BUFFER ]
                      </pre>
                    )}
                  </div>

                  <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                    <h3 style={{ margin: 0, fontSize: isLead ? '17px' : '13px', lineHeight: 1.25 }}>
                      {proj.title}
                    </h3>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '11px',
                        color: 'var(--a-muted)',
                        display: '-webkit-box',
                        WebkitLineClamp: isLead ? 4 : 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {proj.summary}
                    </p>
                    <div style={{ marginTop: 'auto', paddingTop: '6px', fontSize: '10px', fontWeight: 700 }}>
                      {proj.metric ? `[ ${proj.metric} ]` : '[ INSPECT_SPEC ]'}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <hr className="ascii-rule" />

        {/* 03: INTERACTIVE ASCII DRAW PAD */}
        <section id="a-sketch" className="ascii-section">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '24px',
            }}
          >
            <div style={{ flex: '1 1 260px', maxWidth: '420px' }}>
              <div style={{ fontSize: '11px', color: 'var(--a-muted)' }}>
                // [03] INTERACTIVE_DIARY_GRID
              </div>
              <h2 style={{ margin: '6px 0 14px', fontSize: 'clamp(18px, 2.5vw, 26px)' }}>
                CONNECT THE ASCII DOTS
              </h2>
              <div className="ascii-note">
                CHECK!!! Connect markers 1..9 &amp; A..H inside the character grid to sketch
                &ldquo;KG&rdquo;, or paint freely with ASCII symbols.{' '}
                <strong>DOUBLE-CLICK TO CLEAR!</strong>
              </div>
            </div>

            <div style={{ flex: '2 1 420px', display: 'flex', justifyContent: 'flex-end' }}>
              <AsciiDrawPad />
            </div>
          </div>
        </section>

        <hr className="ascii-rule" />

        {/* 04: CREDENTIALS LEDGER (ASCII THUMBNAILS -> CLICK FOR REAL CERTIFICATE IMAGE) */}
        <section id="a-credentials" className="ascii-section">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              gap: '12px',
              marginBottom: '22px',
            }}
          >
            <div>
              <div style={{ fontSize: '11px', color: 'var(--a-muted)' }}>
                // [04] VERIFIED_SEALS.DB — CLICK ANY ITEM TO VIEW REAL CERTIFICATE
              </div>
              <h2 style={{ margin: '6px 0 0', fontSize: 'clamp(18px, 2.5vw, 26px)' }}>
                CREDENTIALS LEDGER ({filteredCerts.length})
              </h2>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(['all', 'certificate', 'badge'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={`ascii-btn ${certFilter === k ? 'is-active' : ''}`}
                  onClick={() => setCertFilter(k)}
                >
                  [ {k.toUpperCase()} ]
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))',
              gap: '14px',
            }}
          >
            {filteredCerts.map((cert, idx) => (
              <article
                key={cert.id}
                className="ascii-box"
                style={{ padding: '10px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '8px' }}
                onClick={() => {
                  setModalShowAscii(false);
                  setSelectedCert(cert);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setModalShowAscii(false);
                    setSelectedCert(cert);
                  }
                }}
              >
                <div style={{ fontSize: '10px', color: 'var(--a-muted)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>({String(idx + 1).padStart(2, '0')}) {cert.issuer}</span>
                  <span>{cert.issued_date}</span>
                </div>

                {cert.logo_name ? (
                  <AsciiImage
                    src={`/media/logos/${cert.logo_name}`}
                    alt={cert.title}
                    cols={46}
                    rows={14}
                    darkMode={darkMode}
                    fontSize="6px"
                    footerLabel="CLICK → VIEW CERT"
                  />
                ) : (
                  <pre style={{ margin: 0, padding: '14px', border: '1px dashed var(--a-ink)', fontSize: '10px', textAlign: 'center' }}>
                    [ SEAL: {cert.kind.toUpperCase()} ]
                  </pre>
                )}

                <div style={{ fontSize: '12px', fontWeight: 700, lineHeight: 1.3 }}>
                  {cert.title}
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <div id="a-contact" className="ascii-footer-spacer" />

      {/* 05: BIERMAN-STYLE REVEAL ASCII FOOTER */}
      <footer className="ascii-footer">
        <div className="ascii-footer-dots" aria-hidden="true">
          {footerDots}
        </div>

        <div
          onClick={handleCopyEmail}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleCopyEmail();
          }}
          title="Click to copy email"
          style={{ overflow: 'hidden', width: '100%' }}
        >
          <div className="ascii-marquee-wrap">
            <span className="ascii-marquee-item">{email}</span>
            <span className="ascii-marquee-item">{email}</span>
            <span className="ascii-marquee-item">{email}</span>
            <span className="ascii-marquee-item">{email}</span>
          </div>
        </div>

        <div
          style={{
            maxWidth: '1320px',
            width: '100%',
            margin: '0 auto',
            padding: '0 24px',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <span style={{ fontSize: '11px', background: 'var(--a-bg)', border: '1px solid var(--a-ink)', padding: '4px 8px' }}>
            © {new Date().getFullYear()} {fullName} • V3.2 ASCII EDITION
          </span>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <a href="/resume" className="ascii-btn">
              [ RESUME.PDF ]
            </a>
            <button type="button" className="ascii-btn" onClick={handleCopyEmail}>
              {copiedEmail ? '[ COPIED ✓ ]' : '[ COPY_EMAIL ]'}
            </button>
            <button type="button" className="ascii-btn" onClick={() => scrollTo('a-hero')}>
              [ ^ TOP ]
            </button>
          </div>
        </div>
      </footer>

      {/* Modal: Reveals Real Full-Resolution Image on Click (with optional ASCII toggle) */}
      {(selectedProject || selectedCert) && (
        <div
          onClick={() => {
            setSelectedProject(null);
            setSelectedCert(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99995,
            background: 'rgba(0, 0, 0, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            className="ascii-box"
            onClick={(e) => e.stopPropagation()}
            style={{ width: 'min(720px, 100%)', maxHeight: '90vh', overflowY: 'auto' }}
          >
            {selectedProject && (
              <>
                <div className="ascii-box-title">
                  <span>+--[ IMAGE_REVEAL // {selectedProject.title} ]--+</span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="ascii-btn"
                      onClick={() => setModalShowAscii((v) => !v)}
                    >
                      {modalShowAscii ? '[ SHOW REAL IMAGE ]' : '[ SHOW ASCII ]'}
                    </button>
                    <button
                      type="button"
                      className="ascii-btn"
                      onClick={() => setSelectedProject(null)}
                    >
                      [ X ]
                    </button>
                  </div>
                </div>

                {selectedProject.image_name &&
                  (modalShowAscii ? (
                    <AsciiImage
                      src={`/media/projects/${selectedProject.image_name}`}
                      alt={selectedProject.title}
                      cols={84}
                      rows={30}
                      darkMode={darkMode}
                      fontSize="7.5px"
                      onClick={() => setModalShowAscii(false)}
                      footerLabel="CLICK → REAL IMAGE"
                    />
                  ) : (
                    <img
                      src={`/media/projects/${selectedProject.image_name}`}
                      alt={selectedProject.title}
                      style={{
                        width: '100%',
                        maxHeight: '380px',
                        objectFit: 'contain',
                        border: '1px solid var(--a-ink)',
                        background: '#ffffff',
                        marginBottom: '12px',
                        display: 'block',
                      }}
                    />
                  ))}

                <div style={{ fontSize: '11px', color: 'var(--a-muted)', marginTop: '8px' }}>
                  {selectedProject.category} • {selectedProject.period}
                </div>
                <h3 style={{ margin: '4px 0 8px', fontSize: '17px' }}>{selectedProject.title}</h3>
                <p style={{ margin: '0 0 10px', fontSize: '12px' }}>{selectedProject.summary}</p>
                {selectedProject.stack && (
                  <div style={{ fontSize: '11px', marginBottom: '12px' }}>
                    STACK: {selectedProject.stack}
                  </div>
                )}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {selectedProject.repo_url && (
                    <a
                      href={selectedProject.repo_url}
                      target="_blank"
                      rel="noreferrer"
                      className="ascii-btn"
                    >
                      [ OPEN_REPO ↗ ]
                    </a>
                  )}
                  <button
                    type="button"
                    className="ascii-btn"
                    onClick={() => setSelectedProject(null)}
                  >
                    [ CLOSE ]
                  </button>
                </div>
              </>
            )}

            {selectedCert && (
              <>
                <div className="ascii-box-title">
                  <span>+--[ CERTIFICATE_REVEAL // {selectedCert.issuer} ]--+</span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="ascii-btn"
                      onClick={() => setModalShowAscii((v) => !v)}
                    >
                      {modalShowAscii ? '[ SHOW REAL IMAGE ]' : '[ SHOW ASCII ]'}
                    </button>
                    <button
                      type="button"
                      className="ascii-btn"
                      onClick={() => setSelectedCert(null)}
                    >
                      [ X ]
                    </button>
                  </div>
                </div>

                {selectedCert.logo_name &&
                  (modalShowAscii ? (
                    <AsciiImage
                      src={`/media/logos/${selectedCert.logo_name}`}
                      alt={selectedCert.title}
                      cols={84}
                      rows={30}
                      darkMode={darkMode}
                      fontSize="7.5px"
                      onClick={() => setModalShowAscii(false)}
                      footerLabel="CLICK → REAL IMAGE"
                    />
                  ) : (
                    <img
                      src={`/media/logos/${selectedCert.logo_name}`}
                      alt={selectedCert.title}
                      style={{
                        width: '100%',
                        maxHeight: '420px',
                        objectFit: 'contain',
                        border: '1px solid var(--a-ink)',
                        background: '#ffffff',
                        marginBottom: '12px',
                        display: 'block',
                      }}
                    />
                  ))}

                <div style={{ fontSize: '11px', color: 'var(--a-muted)', marginTop: '8px' }}>
                  {selectedCert.kind.toUpperCase()} • {selectedCert.issuer} • {selectedCert.issued_date}
                </div>
                <h3 style={{ margin: '4px 0 8px', fontSize: '17px' }}>{selectedCert.title}</h3>
                {selectedCert.description && (
                  <p style={{ margin: '0 0 12px', fontSize: '12px' }}>{selectedCert.description}</p>
                )}
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {selectedCert.file_name && (
                    <a
                      href={`/media/certificates/${selectedCert.file_name}`}
                      target="_blank"
                      rel="noreferrer"
                      className="ascii-btn"
                    >
                      [ OPEN_PDF ↗ ]
                    </a>
                  )}
                  {selectedCert.credential_url && (
                    <a
                      href={selectedCert.credential_url}
                      target="_blank"
                      rel="noreferrer"
                      className="ascii-btn"
                    >
                      [ VERIFY_URL ↗ ]
                    </a>
                  )}
                  <button
                    type="button"
                    className="ascii-btn"
                    onClick={() => setSelectedCert(null)}
                  >
                    [ CLOSE ]
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default V3_2App;
