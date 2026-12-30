import React from 'react';
import {
  CertificateItem,
  PortfolioProfile,
  ProjectItem,
  SiteCustomization,
} from '../types/portfolio';

interface ResumeSheetPreviewProps {
  profile: PortfolioProfile;
  customization: Pick<
    SiteCustomization,
    | 'contactEmail'
    | 'contactPhone'
    | 'internshipTitle'
    | 'internshipMeta'
    | 'internshipSummary'
    | 'internshipTags'
  > & {
    githubUrl?: string;
    linkedinUrl?: string;
    leetcodeUrl?: string;
    codeforcesUrl?: string;
    kaggleUrl?: string;
    portfolioUrl?: string;
  };
  projects: ProjectItem[];
  certificates: CertificateItem[];
  createdDateLabel: string;
}

const SECTION_HEADING_STYLE: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: 700,
  letterSpacing: '0.075em',
  textTransform: 'uppercase',
  color: '#1e3a8a',
  borderBottom: '1.5px solid #cbd5e1',
  paddingBottom: '4px',
  margin: '16px 0 8px',
};

const ROW_STYLE: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'baseline',
  gap: '14px',
  fontSize: '11.2px',
  lineHeight: 1.48,
};

/**
 * Clean two-page A4 ATS resume sheet styled to match karthikeya(08-12-26).pdf,
 * including Career Objective, Education, Work Experience, Projects, Skills,
 * Certifications (with verification links), and Achievements.
 */
export const ResumeSheetPreview: React.FC<ResumeSheetPreviewProps> = ({
  profile,
  customization,
  projects,
  certificates,
  createdDateLabel,
}) => {
  const activeCgpa =
    profile.current_cgpa !== null && profile.current_cgpa !== undefined
      ? `${profile.current_cgpa.toFixed(2)} / ${profile.cgpa_scale}`
      : 'In Progress';

  const linkItems = [
    { label: 'Portfolio', url: customization.portfolioUrl || 'https://karthikeya.dev' },
    { label: 'LinkedIn', url: customization.linkedinUrl || 'https://www.linkedin.com/in/karthikeya-ganugula' },
    { label: 'GitHub', url: customization.githubUrl || 'https://github.com/KarthikIsCodingNow' },
    { label: 'LeetCode', url: customization.leetcodeUrl || 'https://leetcode.com/u/KarthikIsCodingNow/' },
    { label: 'Kaggle', url: customization.kaggleUrl || 'https://www.kaggle.com/karthikeyaganugula' },
    { label: 'CodeChef', url: customization.codeforcesUrl || '' },
  ].filter((item) => Boolean(item.url));

  const expBullets = (customization.internshipSummary || '')
    .split(/\n|(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <article
      className="vm-latex-preview-sheet"
      aria-label="A4 resume preview sheet"
      style={{
        fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', Helvetica, Arial, sans-serif",
        fontSize: '11.2px',
        lineHeight: 1.5,
        color: '#1f2937',
        background: '#ffffff',
        padding: 'clamp(28px, 4.2vw, 48px)',
        maxWidth: '210mm',
        margin: '0 auto',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.08)',
        boxSizing: 'border-box',
      }}
    >
      <header style={{ marginBottom: '10px' }}>
        <h2
          style={{
            margin: 0,
            fontSize: '24px',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            color: '#0284c7',
          }}
        >
          {profile.full_name}
        </h2>
        <div style={{ marginTop: '4px', fontSize: '10.5px', color: '#374151', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
          <span>{customization.contactEmail || profile.email}</span>
          <span>{customization.contactPhone || profile.phone}</span>
          <span>{profile.location}</span>
        </div>
        {linkItems.length > 0 && (
          <div style={{ marginTop: '2px', fontSize: '10.5px', display: 'flex', flexWrap: 'wrap', gap: '8px', color: '#0284c7' }}>
            {linkItems.map((item, idx) => (
              <React.Fragment key={item.label}>
                {idx > 0 && <span style={{ color: '#9ca3af' }}>|</span>}
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#0284c7', textDecoration: 'none', fontWeight: 500 }}
                >
                  {item.label}
                </a>
              </React.Fragment>
            ))}
          </div>
        )}
      </header>

      {profile.objective && (
        <section>
          <h3 style={SECTION_HEADING_STYLE}>CAREER OBJECTIVE</h3>
          <p style={{ margin: 0, fontSize: '10.8px', color: '#374151' }}>{profile.objective}</p>
        </section>
      )}

      <section>
        <h3 style={SECTION_HEADING_STYLE}>EDUCATION</h3>
        <div style={ROW_STYLE}>
          <span>
            <strong>{profile.degree}</strong> – {profile.institution}
            {activeCgpa !== 'In Progress' ? ` · CGPA: ${activeCgpa}` : ''}
          </span>
          <span style={{ color: '#6b7280', whiteSpace: 'nowrap' }}>{profile.graduation_year}</span>
        </div>
        <div style={ROW_STYLE}>
          <span>
            <strong>Senior Secondary (XII), {profile.inter_board}</strong> – {profile.inter_institution}, {profile.inter_stream} – {profile.inter_score}
          </span>
          <span style={{ color: '#6b7280', whiteSpace: 'nowrap' }}>{profile.inter_year}</span>
        </div>
        <div style={ROW_STYLE}>
          <span>
            <strong>Secondary (X), {profile.school_board}</strong> – {profile.school_institution} – {profile.school_score}
          </span>
          <span style={{ color: '#6b7280', whiteSpace: 'nowrap' }}>{profile.school_year}</span>
        </div>
      </section>

      {customization.internshipTitle && (
        <section>
          <h3 style={SECTION_HEADING_STYLE}>WORK EXPERIENCE</h3>
          <div style={ROW_STYLE}>
            <strong>{customization.internshipTitle}</strong>
            <span style={{ color: '#6b7280', whiteSpace: 'nowrap' }}>{customization.internshipMeta}</span>
          </div>
          {customization.internshipTags && (
            <div style={{ fontSize: '10.2px', color: '#4b5563', fontStyle: 'italic', margin: '2px 0 4px' }}>
              Tech: {customization.internshipTags}
            </div>
          )}
          <ul style={{ margin: '2px 0 0', paddingLeft: '16px', fontSize: '10.6px' }}>
            {expBullets.map((line, i) => (
              <li key={i} style={{ marginBottom: '2px' }}>{line}</li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 style={SECTION_HEADING_STYLE}>PROJECTS</h3>
        {projects.slice(0, 6).map((p) => (
          <div key={p.id} style={{ marginBottom: '7px' }}>
            <div style={ROW_STYLE}>
              <span>
                {p.repo_url ? (
                  <a
                    href={p.repo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#0284c7', fontWeight: 700, textDecoration: 'none' }}
                  >
                    {p.title} ↗
                  </a>
                ) : (
                  <strong style={{ color: '#0284c7' }}>{p.title}</strong>
                )}
              </span>
              <span style={{ color: '#6b7280', whiteSpace: 'nowrap' }}>{p.period}</span>
            </div>
            {p.stack && (
              <div style={{ fontSize: '10.2px', color: '#4b5563', fontStyle: 'italic', margin: '1px 0 2px' }}>
                Tech: {p.stack}
              </div>
            )}
            <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '10.5px' }}>
              <li>{p.summary}</li>
              {p.metric && <li>{p.metric}</li>}
            </ul>
          </div>
        ))}
      </section>

      <section>
        <h3 style={SECTION_HEADING_STYLE}>SKILLS</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', rowGap: '3px', columnGap: '10px', fontSize: '10.5px' }}>
          <strong>Languages</strong><span>Python, JavaScript, TypeScript, Java, C</span>
          <strong>Frontend</strong><span>React, Next.js, Tailwind CSS, HTML5, CSS, Apache ECharts</span>
          <strong>Backend &amp; Data</strong><span>Node.js, Express, Flask, MongoDB, Supabase, Neo4j</span>
          <strong>AI / ML</strong><span>PyTorch, TensorFlow / TensorFlow.js, OpenCV, Computer Vision, Machine Learning, Prompt Design</span>
          <strong>Tools</strong><span>Git, GitHub, Vercel, Docker, Vitest, VS Code</span>
          <strong>Core &amp; Design</strong><span>Data Structures, Algorithms, UI/UX Design, Adobe After Effects</span>
        </div>
      </section>

      {certificates.length > 0 && (
        <section>
          <h3 style={SECTION_HEADING_STYLE}>CERTIFICATIONS</h3>
          <ul style={{ margin: '2px 0 0', paddingLeft: '16px', fontSize: '10.5px' }}>
            {certificates.map((c) => (
              <li key={c.id} style={{ marginBottom: '4px' }}>
                <div style={ROW_STYLE}>
                  <span>
                    {c.credential_url ? (
                      <a
                        href={c.credential_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#0284c7', fontWeight: 700, textDecoration: 'none' }}
                      >
                        {c.title} ↗
                      </a>
                    ) : (
                      <strong style={{ color: '#0284c7' }}>{c.title}</strong>
                    )}{' '}
                    <span style={{ color: '#4b5563' }}>({c.issuer})</span>
                  </span>
                  <span style={{ color: '#6b7280', whiteSpace: 'nowrap' }}>{c.issued_date}</span>
                </div>
                {c.description && (
                  <div style={{ color: '#374151', fontSize: '10.2px', marginTop: '1px' }}>
                    {c.description}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3 style={SECTION_HEADING_STYLE}>ACHIEVEMENTS</h3>
        <ul style={{ margin: '2px 0 0', paddingLeft: '16px', fontSize: '10.5px' }}>
          <li>Competed in Chess and Karate at the National Level; 2nd place in a State-level Karate Championship; 1st place in the Andhra Pradesh Inter-School Taekwondo Championship.</li>
          <li>Completed all 8 levels of Hindi language examinations by age 11, recognized by the India Book of Records.</li>
          <li>Selected for an International Olympiad; participated in multiple state-level quizzes and academic competitions.</li>
          <li>Completed a 10K marathon at 8:12/km pace.</li>
        </ul>
      </section>

      <footer style={{ marginTop: '10px', fontSize: '9.5px', color: '#9ca3af', textAlign: 'right' }}>
        <em>Synced {createdDateLabel}</em>
      </footer>
    </article>
  );
};
