import React, { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  FileText,
  Image as ImageIcon,
  Mail,
  Phone,
} from 'lucide-react';
import { PublicPortfolioData } from '../types/portfolio';
import { RotatingScrollIndicator } from './RotatingScrollIndicator';
import {
  GitHubIcon,
  InstagramIcon,
  LeetCodeIcon,
  LinkedInIcon,
} from './SocialBrandIcons';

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
  const [previewCertId, setPreviewCertId] = useState<number | null>(null);
  const { profile, cgpaHistory, certificates, projects, customization } = data;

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

  const sanitizedTel = customization.contactPhone.replace(/[^+\d]/g, '');

  return (
    <main>
      {/* 1. TYPOGRAPHIC HERO SECTION */}
      <section className="vm-hero" aria-label="Introduction">
        <div
          className="vm-container"
          style={{
            width: '100%',
            flex: '1 1 auto',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div className="vm-hero-center">
            <span className="vm-hero-kicker">{heroKickerText}</span>
            <h1 className="vm-hero-title">
              {customization.heroTitleLine1}
              {customization.heroTitleLine2 ? (
                <>
                  <br />
                  {customization.heroTitleLine2}
                </>
              ) : null}
            </h1>
          </div>

          {customization.showHeroSocialRail && (
            <aside
              className="vm-hero-rail"
              aria-label="Direct social and contact channels"
            >
              {isSafeHttpUrl(customization.linkedinUrl) && (
                <a
                  href={customization.linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-hero-rail-btn"
                  aria-label="LinkedIn"
                  title="LinkedIn"
                >
                  <LinkedInIcon size={18} />
                </a>
              )}
              {isSafeHttpUrl(customization.leetcodeUrl) && (
                <a
                  href={customization.leetcodeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-hero-rail-btn"
                  aria-label="LeetCode"
                  title="LeetCode"
                >
                  <LeetCodeIcon size={18} />
                </a>
              )}
              {isSafeHttpUrl(customization.githubUrl) && (
                <a
                  href={customization.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-hero-rail-btn"
                  aria-label="GitHub"
                  title="GitHub"
                >
                  <GitHubIcon size={18} />
                </a>
              )}
              {isSafeHttpUrl(customization.instagramUrl) && (
                <a
                  href={customization.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vm-hero-rail-btn"
                  aria-label="Instagram"
                  title="Instagram"
                >
                  <InstagramIcon size={18} />
                </a>
              )}
              <a
                href={`mailto:${customization.contactEmail}`}
                className="vm-hero-rail-btn"
                aria-label={`Mail ${customization.contactEmail}`}
                title={customization.contactEmail}
              >
                <Mail size={18} />
              </a>
              <a
                href={`tel:${sanitizedTel}`}
                className="vm-hero-rail-btn"
                aria-label={`Call ${customization.contactPhone}`}
                title={customization.contactPhone}
              >
                <Phone size={18} />
              </a>
            </aside>
          )}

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

            {projects.map((project, idx) => (
              <article key={project.id} className="vm-service-card">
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
                    {isSafeHttpUrl(project.repo_url) && (
                      <a
                        href={project.repo_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="vm-pill-tag vm-pill-tag-action"
                      >
                        REPOSITORY <ArrowUpRight size={12} />
                      </a>
                    )}
                  </div>
                </div>
                <div className="vm-card-arrow" aria-hidden="true">
                  <ArrowRight size={36} />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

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
              const isImage =
                Boolean(cert.file_mime?.startsWith('image/')) &&
                Boolean(cert.file_name);
              const fileHref = cert.file_name
                ? `/media/certificates/${encodeURIComponent(cert.file_name)}`
                : '';

              return (
                <article
                  key={cert.id}
                  className="vm-service-card vm-service-card-maroon"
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
                      {isSafeHttpUrl(cert.credential_url) && (
                        <a
                          href={cert.credential_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="vm-pill-tag vm-pill-tag-light-action"
                        >
                          VERIFY CREDENTIAL <ArrowUpRight size={12} />
                        </a>
                      )}
                      {fileHref && (
                        <a
                          href={fileHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="vm-pill-tag vm-pill-tag-light-action"
                        >
                          <FileText size={12} />
                          {cert.file_mime === 'application/pdf'
                            ? 'OPEN PDF'
                            : 'OPEN IMAGE'}
                        </a>
                      )}
                      {isImage && (
                        <button
                          type="button"
                          className="vm-pill-tag vm-pill-tag-light"
                          style={{ background: 'transparent', cursor: 'pointer' }}
                          onClick={() =>
                            setPreviewCertId(
                              previewCertId === cert.id ? null : cert.id
                            )
                          }
                        >
                          <ImageIcon size={12} />
                          {previewCertId === cert.id
                            ? 'HIDE PREVIEW'
                            : 'PREVIEW'}
                        </button>
                      )}
                    </div>

                    {isImage && previewCertId === cert.id && (
                      <img
                        src={fileHref}
                        alt={`${cert.title} certificate`}
                        className="vm-cert-thumb"
                      />
                    )}
                  </div>
                  <div className="vm-card-arrow" aria-hidden="true">
                    <ArrowRight size={36} />
                  </div>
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
            </nav>
          </div>
        </div>
      </footer>
    </main>
  );
};
