import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  FileText,
  X,
} from 'lucide-react';
import { PublicPortfolioData } from '../types/portfolio';
import { RotatingScrollIndicator } from './RotatingScrollIndicator';
import {
  FloatingProfileDock,
  GeniePhase,
  HeroPortraitStage,
} from './HeroPortraitGenie';

interface PortfolioSectionsProps {
  data: PublicPortfolioData;
  onNavigate: (path: string) => void;
}

function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSafeMediaOrHttpUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/media/')) return true;
  return isSafeHttpUrl(url);
}

function splitTags(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export const PortfolioSections: React.FC<PortfolioSectionsProps> = ({
  data,
  onNavigate,
}) => {
  const [expandedProjectImage, setExpandedProjectImage] = useState<{
    src: string;
    title: string;
    meta: string;
    repoUrl?: string;
  } | null>(null);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [geniePhase, setGeniePhase] = useState<GeniePhase>('hero');
  const dockTargetRef = useRef<HTMLDivElement | null>(null);
  const heroTitleRef = useRef<HTMLHeadingElement | null>(null);

  const { profile, cgpaHistory, certificates, projects, customization } = data;

  const hasHeroPortrait = isSafeMediaOrHttpUrl(customization.heroPortraitUrl);
  const hasHeroBanner = isSafeMediaOrHttpUrl(customization.heroBannerUrl);
  const heroRevealLabel =
    customization.heroRevealText?.trim() ||
    'CS MAJOR · AI & COMPUTER VISION SYSTEMS';

  useEffect(() => {
    if (window.scrollY <= 48) {
      setGeniePhase('hero');
    } else {
      setGeniePhase('docked');
    }
  }, [hasHeroPortrait]);

  useEffect(() => {
    if (!expandedProjectImage && !policyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedProjectImage(null);
        setPolicyOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expandedProjectImage, policyOpen]);

  const formattedCgpa =
    profile.current_cgpa !== null && profile.current_cgpa !== undefined
      ? `${profile.current_cgpa.toFixed(2)} / ${profile.cgpa_scale}`
      : 'IN PROGRESS (2024–2028)';

  const heroKickerText =
    customization.heroKicker.trim() ||
    `${profile.full_name} · ${profile.degree} · ${profile.institution}`;

  const footerText =
    customization.footerNote.trim() ||
    `© 2026 ${profile.full_name.toUpperCase()} · ${profile.location.toUpperCase()} · ${customization.contactPhone} · ${customization.contactEmail.toUpperCase()}`;

  return (
    <main className="vm-public-main">
      {/* FLOATING TOP-RIGHT PROFILE CIRCLE + PILL SOCIAL DOCK */}
      <FloatingProfileDock
        customization={customization}
        fullName={profile.full_name}
        contactPhone={customization.contactPhone}
        showPortraitInCircle={geniePhase === 'docked'}
        railExpanded={geniePhase === 'docked'}
        dockTargetRef={dockTargetRef}
      />

      {/* 1. TYPOGRAPHIC HERO SECTION */}
      <section className="vm-hero" aria-label="Introduction">
        {hasHeroBanner && (
          <div className="vm-hero-banner-wrap" aria-hidden="true">
            <img
              src={customization.heroBannerUrl}
              alt=""
              className="vm-hero-banner-img"
            />
            <div className="vm-hero-banner-scrim" />
          </div>
        )}

        <div className="vm-container vm-hero-inner">
          <div className="vm-hero-stage">
            <div
              className={`vm-hero-center ${
                geniePhase === 'hero' ? '' : 'is-genie-hidden'
              }`}
            >
              <span className="vm-hero-kicker">{heroKickerText}</span>
              <h1 ref={heroTitleRef} className="vm-hero-title">
                {customization.heroTitleLine1}
                {customization.heroTitleLine2 ? (
                  <>
                    <br />
                    {customization.heroTitleLine2}
                  </>
                ) : null}
              </h1>
            </div>

            <div
              className={`vm-hero-scroll-reveal ${
                geniePhase === 'docked' || geniePhase === 'to-dock'
                  ? 'is-visible'
                  : ''
              }`}
              aria-hidden={geniePhase === 'hero'}
            >
              <span className="vm-hero-reveal-kicker">FOCUS &amp; MAJOR</span>
              <p className="vm-hero-reveal-text">{heroRevealLabel}</p>
            </div>

            <HeroPortraitStage
              customization={customization}
              fullName={profile.full_name}
              dockTargetRef={dockTargetRef}
              titleRef={heroTitleRef}
              phase={geniePhase}
              onPhaseChange={setGeniePhase}
            />
          </div>

          <div className="vm-hero-meta-row">
            <div className="vm-meta-col-left">
              <p className="vm-meta-heading">
                {customization.heroLocationLabel}
              </p>
              <p className="vm-meta-sub">
                CGPA: {formattedCgpa} · XII: {profile.inter_score || '94.90%'} · X: {profile.school_score || '95.83%'}
              </p>
            </div>

            <RotatingScrollIndicator ringText={customization.scrollRingText} />

            <div className="vm-meta-col-right">
              <p className="vm-meta-heading">{profile.availability_status}</p>
              <p className="vm-meta-sub">{customization.heroRightSub}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SKEWED MARQUEE SECTION */}
      <section id="marquee" className="vm-marquee-band" aria-label="Capabilities marquee">
        <div className="vm-marquee-track vm-marquee-forward">
          <span className="vm-marquee-text-primary">
            {customization.marqueeRow1}
          </span>
          <span className="vm-marquee-text-primary" aria-hidden="true">
            {customization.marqueeRow1}
          </span>
        </div>

        <div className="vm-marquee-track vm-marquee-reverse">
          <span className="vm-marquee-text-muted">
            {customization.marqueeRow2}
          </span>
          <span className="vm-marquee-text-muted" aria-hidden="true">
            {customization.marqueeRow2}
          </span>
        </div>
      </section>

      {/* 3. VERTICAL SERVICE LIST: EXPERIENCE & PROJECTS */}
      <section id="projects" className="vm-section-alabaster" aria-labelledby="projects-heading">
        <div className="vm-container">
          <div className="vm-section-head">
            <div>
              <span className="vm-section-kicker">
                {customization.systemsKicker}
              </span>
              <h2 id="projects-heading" className="vm-section-title">
                {customization.systemsHeading}
              </h2>
            </div>
            <p className="vm-section-sub">{profile.objective}</p>
          </div>

          <div className="vm-card-list-light">
            {/* Featured Internship Card */}
            <article className="vm-service-card">
              <div className="vm-card-index">{customization.internshipIndex}</div>
              <div>
                <h3 className="vm-card-title vm-card-title-7vw">
                  {customization.internshipTitle}
                </h3>
                <p className="vm-card-meta-line">
                  {customization.internshipMeta}
                </p>
                <p className="vm-card-body">
                  {customization.internshipSummary}
                </p>
                <div className="vm-tag-row">
                  {splitTags(customization.internshipTags).map((tag) => (
                    <span key={tag} className="vm-pill-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <div className="vm-card-arrow" aria-hidden="true">
                <ArrowRight size={36} />
              </div>
            </article>

            {projects.map((project, idx) => {
              const projectImgSrc = project.image_name
                ? `/media/projects/${encodeURIComponent(project.image_name)}`
                : '';
              const hasRepo = isSafeHttpUrl(project.repo_url);

              return (
                <article
                  key={project.id}
                  className="vm-service-card vm-service-card-with-media"
                >
                  <div className="vm-card-index">
                    {String(idx + 1).padStart(2, '0')}
                  </div>
                  <div>
                    <h3 className="vm-card-title">{project.title}</h3>
                    <p className="vm-card-meta-line">
                      {project.category} · {project.metric} · {project.period}
                    </p>
                    <p className="vm-card-body">{project.summary}</p>
                    <div className="vm-tag-row">
                      {splitTags(project.stack).map((tech) => (
                        <span key={tech} className="vm-pill-tag">
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>
                  {projectImgSrc || hasRepo ? (
                    <div className="vm-card-media-col">
                      {projectImgSrc && (
                        <button
                          type="button"
                          className="vm-project-thumb-btn"
                          aria-label={`View full image for ${project.title}`}
                          onClick={() =>
                            setExpandedProjectImage({
                              src: projectImgSrc,
                              title: project.title,
                              meta: `${project.category} · ${project.period}`,
                              repoUrl: hasRepo ? project.repo_url : undefined,
                            })
                          }
                        >
                          <img
                            src={projectImgSrc}
                            alt={`${project.title} visual preview`}
                            className="vm-project-thumb"
                          />
                        </button>
                      )}
                      {hasRepo && (
                        <a
                          href={project.repo_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="vm-pill-tag vm-pill-tag-action vm-media-action-btn"
                        >
                          OPEN PROJECT <ArrowUpRight size={12} />
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="vm-card-arrow" aria-hidden="true">
                      <ArrowRight size={36} />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* PROJECT IMAGE BLURRED LIGHTBOX MODAL */}
      {expandedProjectImage && (
        <div
          className="vm-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${expandedProjectImage.title} full image preview`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setExpandedProjectImage(null);
            }
          }}
        >
          <div className="vm-lightbox-frame">
            <div className="vm-lightbox-head">
              <div>
                <div className="font-mono-meta" style={{ fontSize: '11px', opacity: 0.78 }}>
                  {expandedProjectImage.meta}
                </div>
                <strong className="font-mono-meta" style={{ fontSize: '14px' }}>
                  {expandedProjectImage.title}
                </strong>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                {expandedProjectImage.repoUrl && (
                  <a
                    href={expandedProjectImage.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="vm-btn-pill-light"
                  >
                    OPEN PROJECT <ArrowUpRight size={13} style={{ marginLeft: '4px' }} />
                  </a>
                )}
                <button
                  type="button"
                  aria-label="Close image popup"
                  className="vm-btn-pill-light vm-btn-pill-outline-light"
                  onClick={() => setExpandedProjectImage(null)}
                >
                  <X size={14} style={{ marginRight: '4px' }} />
                  ESC
                </button>
              </div>
            </div>
            <img
              src={expandedProjectImage.src}
              alt={`${expandedProjectImage.title} full preview`}
              className="vm-lightbox-img"
            />
          </div>
        </div>
      )}

      {/* 4. CERTIFICATIONS, CGPA & ACADEMICS */}
      <section
        id="certifications"
        className="vm-section-maroon"
        aria-labelledby="certifications-heading"
      >
        <div className="vm-container">
          <div className="vm-section-head">
            <div>
              <span className="vm-section-kicker">
                {customization.credentialsKicker}
              </span>
              <h2 id="certifications-heading" className="vm-section-title">
                {customization.credentialsHeading}
              </h2>
            </div>
          </div>

          <div className="vm-card-list-maroon">
            {/* University + Live CGPA */}
            <article className="vm-service-card vm-service-card-maroon">
              <div className="vm-card-index">EDU</div>
              <div>
                <h3 className="vm-card-title">{profile.degree}</h3>
                <p className="vm-card-meta-line">
                  {profile.institution} · {profile.graduation_year} ·{' '}
                  {profile.current_semester}
                </p>
                <div className="vm-tag-row">
                  <span className="vm-pill-tag vm-pill-tag-light">
                    CGPA: {formattedCgpa}
                  </span>
                  <span className="vm-pill-tag vm-pill-tag-light">
                    {profile.inter_institution || 'Sr Junior College'} ({profile.inter_board || 'XII BIEAP'}): {profile.inter_score || '94.90%'} ({profile.inter_year || '2024'})
                  </span>
                  <span className="vm-pill-tag vm-pill-tag-light">
                    {profile.school_institution || "Nri's Indian Springs"} ({profile.school_board || 'X BSEAP'}): {profile.school_score || '95.83%'} ({profile.school_year || '2022'})
                  </span>
                </div>
              </div>
              <div className="vm-card-arrow" aria-hidden="true">
                <ArrowRight size={36} />
              </div>
            </article>

            {/* Semester CGPA History Entries */}
            {cgpaHistory.map((entry, idx) => (
              <article
                key={entry.id}
                className="vm-service-card vm-service-card-maroon"
              >
                <div className="vm-card-index">
                  G{String(idx + 1).padStart(2, '0')}
                </div>
                <div>
                  <h3 className="vm-card-title">{entry.semester_label}</h3>
                  <p className="vm-card-meta-line">
                    RECORDED {entry.recorded_date}
                    {entry.credits ? ` · ${entry.credits} CREDITS` : ''}
                  </p>
                  {entry.notes && <p className="vm-card-body">{entry.notes}</p>}
                  <div className="vm-tag-row">
                    <span className="vm-pill-tag vm-pill-tag-light">
                      SGPA: {entry.sgpa.toFixed(2)}
                    </span>
                    <span className="vm-pill-tag vm-pill-tag-light">
                      CUMULATIVE CGPA: {entry.cgpa.toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="vm-card-arrow" aria-hidden="true">
                  <ArrowRight size={36} />
                </div>
              </article>
            ))}

            {/* Certificates & Badges */}
            {certificates.map((cert, idx) => {
              const fileHref = cert.file_name
                ? `/media/certificates/${encodeURIComponent(cert.file_name)}`
                : '';
              const logoSrc = cert.logo_name
                ? `/media/logos/${encodeURIComponent(cert.logo_name)}`
                : '';
              const hasLink = isSafeHttpUrl(cert.credential_url);

              return (
                <article
                  key={cert.id}
                  className="vm-service-card vm-service-card-maroon vm-service-card-with-media"
                >
                  <div className="vm-card-index">
                    C{String(idx + 1).padStart(2, '0')}
                  </div>
                  <div>
                    <h3 className="vm-card-title">{cert.title}</h3>
                    <p className="vm-card-meta-line">
                      {cert.kind} · {cert.issuer} · {cert.issued_date}
                      {cert.credential_id ? ` · ID: ${cert.credential_id}` : ''}
                    </p>
                    {cert.description && (
                      <p className="vm-card-body">{cert.description}</p>
                    )}

                    <div className="vm-tag-row">
                      {splitTags(cert.skills).map((skill) => (
                        <span
                          key={skill}
                          className="vm-pill-tag vm-pill-tag-light"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                  {logoSrc || fileHref || hasLink ? (
                    <div className="vm-card-media-col vm-card-media-col-cert">
                      {logoSrc && (
                        <img
                          src={logoSrc}
                          alt={`${cert.issuer} logo`}
                          className="vm-cert-logo"
                        />
                      )}
                      <div className="vm-cert-media-actions">
                        {fileHref && (
                          <a
                            href={fileHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="vm-pill-tag vm-pill-tag-light-action vm-media-action-btn"
                          >
                            <FileText size={12} />
                            {cert.file_mime === 'application/pdf'
                              ? 'OPEN PDF'
                              : 'OPEN FILE'}
                          </a>
                        )}
                        {hasLink && (
                          <a
                            href={cert.credential_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="vm-pill-tag vm-pill-tag-light-action vm-media-action-btn"
                          >
                            VERIFY LINK <ArrowUpRight size={12} />
                          </a>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="vm-card-arrow" aria-hidden="true">
                      <ArrowRight size={36} />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. SKILLS & VERIFIED BENCHMARKS */}
      <section
        id="skills"
        className="vm-section-alabaster"
        aria-labelledby="skills-heading"
      >
        <div className="vm-container">
          <div className="vm-section-head">
            <div>
              <span className="vm-section-kicker">
                {customization.benchmarksKicker}
              </span>
              <h2 id="skills-heading" className="vm-section-title">
                {customization.benchmarksHeading}
              </h2>
            </div>
            <p className="vm-section-sub">{customization.benchmarksSub}</p>
          </div>

          <div className="vm-card-list-light">
            <div className="vm-benchmark-row">
              <span className="vm-benchmark-label">LANGUAGES</span>
              <span className="vm-benchmark-desc">
                JavaScript, TypeScript, C Programming, Python, Java, HTML5, CSS
              </span>
              <span className="vm-benchmark-val">CORE</span>
            </div>
            <div className="vm-benchmark-row">
              <span className="vm-benchmark-label">AI / VISION</span>
              <span className="vm-benchmark-desc">
                Machine Learning, Computer Vision, TensorFlow, PyTorch, OpenCV,
                Algorithms, Data Structures
              </span>
              <span className="vm-benchmark-val">ML + CV</span>
            </div>
            <div className="vm-benchmark-row">
              <span className="vm-benchmark-label">WEB / TOOLING</span>
              <span className="vm-benchmark-desc">
                React, Next.js, Node.js, Express, MongoDB, Supabase, Git, GitHub,
                Vercel, VS Code, Adobe After Effects, UI &amp; UX Design
              </span>
              <span className="vm-benchmark-val">STACK</span>
            </div>
            <div className="vm-benchmark-row">
              <span className="vm-benchmark-label">INDIA BOOK OF RECORDS</span>
              <span className="vm-benchmark-desc">
                Completed all 8 levels of Hindi language examinations (Prathama
                to advanced levels) by age 11; equivalent Sanskrit language exams
              </span>
              <span className="vm-benchmark-val">8 / 8</span>
            </div>
            <div className="vm-benchmark-row">
              <span className="vm-benchmark-label">MARTIAL ARTS &amp; CHESS</span>
              <span className="vm-benchmark-desc">
                Chess (National Level), Karate (2nd Place State, Nationals
                Selection), Taekwondo (1st Place AP Inter-School), Badminton,
                Swimming, Drawing
              </span>
              <span className="vm-benchmark-val">NATIONALS</span>
            </div>
            <div className="vm-benchmark-row">
              <span className="vm-benchmark-label">10K MARATHON</span>
              <span className="vm-benchmark-desc">
                Completed 10K endurance run
              </span>
              <span className="vm-benchmark-val">8:12 / KM</span>
            </div>
            <div className="vm-benchmark-row">
              <span className="vm-benchmark-label">TYPING VELOCITY</span>
              <span className="vm-benchmark-desc">Sustained keyboard speed</span>
              <span className="vm-benchmark-val">60 WPM</span>
            </div>
          </div>
        </div>
      </section>

      {/* 6. GIANT CTA & FOOTER */}
      <footer id="contact" className="vm-cta-section">
        <div className="vm-container">
          <div className="vm-cta-center">
            <h2 className="vm-cta-heading">
              {customization.ctaLine1}
              {customization.ctaLine2 ? (
                <>
                  <br />
                  {customization.ctaLine2}
                </>
              ) : null}
            </h2>
            <div className="vm-cta-actions">
              <a
                href={`mailto:${customization.contactEmail}`}
                className="vm-pill-cta"
              >
                {customization.ctaPrimaryLabel} <ArrowUpRight size={16} />
              </a>
              <a
                href="/admin"
                className="vm-pill-cta vm-pill-cta-outline"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/admin');
                }}
              >
                {customization.ctaSecondaryLabel}
              </a>
            </div>
          </div>

          <div className="vm-footer">
            <span className="vm-footer-meta">{footerText}</span>

            <nav className="vm-footer-links" aria-label="Footer social links">
              {isSafeHttpUrl(customization.linkedinUrl) && (
                <a
                  href={customization.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  LINKEDIN ↗
                </a>
              )}
              {isSafeHttpUrl(customization.githubUrl) && (
                <a
                  href={customization.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  GITHUB ↗
                </a>
              )}
              {isSafeHttpUrl(customization.leetcodeUrl) && (
                <a
                  href={customization.leetcodeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  LEETCODE ↗
                </a>
              )}
              {isSafeHttpUrl(customization.instagramUrl) && (
                <a
                  href={customization.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  INSTAGRAM ↗
                </a>
              )}
              {isSafeHttpUrl(customization.kaggleUrl) && (
                <a
                  href={customization.kaggleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  KAGGLE ↗
                </a>
              )}
              {isSafeHttpUrl(customization.codechefUrl) && (
                <a
                  href={customization.codechefUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-footer-link"
                >
                  CODECHEF ↗
                </a>
              )}
              <a
                href="/admin"
                className="vm-footer-link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/admin');
                }}
              >
                ADMIN
              </a>
              <button
                type="button"
                className="vm-footer-link vm-footer-link-btn"
                onClick={() => setPolicyOpen(true)}
              >
                PRIVACY &amp; REPO POLICY
              </button>
            </nav>
          </div>

          <div className="vm-footer-policy-bar">
            <span>
              OPEN-SOURCE USAGE POLICY: ALL PUBLIC REPOSITORIES ARE SHARED FOR
              LEARNING, REVIEW, AND ATTRIBUTION-PRESERVING REFERENCE ONLY —
              WHOLESALE COPYING OR PLAGIARIZING WORK WITHOUT LICENSE COMPLIANCE IS
              PROHIBITED.
            </span>
          </div>
        </div>
      </footer>

      {/* PRIVACY & OPEN-SOURCE USAGE POLICY MODAL */}
      {policyOpen && (
        <div
          className="vm-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Privacy and Open-Source Repository Usage Policy"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPolicyOpen(false);
            }
          }}
        >
          <div className="vm-lightbox-frame vm-policy-modal">
            <div className="vm-lightbox-head">
              <div>
                <div
                  className="font-mono-meta"
                  style={{ fontSize: '11px', color: 'var(--accent)' }}
                >
                  LEGAL &amp; ETHICAL DISCLOSURE
                </div>
                <strong className="font-mono-meta" style={{ fontSize: '15px' }}>
                  PRIVACY &amp; OPEN-SOURCE REPOSITORY POLICY
                </strong>
              </div>
              <button
                type="button"
                className="vm-btn-pill-light vm-btn-pill-outline-light"
                onClick={() => setPolicyOpen(false)}
              >
                <X size={14} style={{ marginRight: '4px' }} />
                CLOSE (ESC)
              </button>
            </div>
            <div className="vm-policy-body">
              <div>
                <h3 className="vm-policy-subhead">1. RIGHTFUL OPEN-SOURCE USAGE</h3>
                <p>
                  Public source repositories linked from this portfolio are
                  published by <strong>{profile.full_name}</strong> for
                  educational review, recruiter/engineering evaluation, and
                  legitimate open-source collaboration under each repository&apos;s
                  declared license terms.
                </p>
                <p>
                  You must <strong>not</strong> copy, clone, strip copyright or
                  attribution notices, re-brand, or pass off any project, codebase,
                  UI design, or documentation from these repositories as your own
                  original work in academic submissions, interviews, or commercial
                  products.
                </p>
              </div>
              <div>
                <h3 className="vm-policy-subhead">2. PRIVACY &amp; ZERO TRACKING</h3>
                <p>
                  This site collects zero third-party advertising cookies or
                  behavioral analytics profiles. Only strictly necessary security
                  cookies (`HttpOnly`, `SameSite=Strict`) are issued when
                  authenticating into the Admin Vault.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
