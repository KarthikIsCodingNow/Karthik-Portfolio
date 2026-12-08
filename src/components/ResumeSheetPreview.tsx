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
  >;
  projects: ProjectItem[];
  certificates: CertificateItem[];
  createdDateLabel: string;
}

/**
 * Monochrome with Royal Blue headings ATS sheet preview matching the generated
 * LaTeX resume and A4 print-to-PDF layout.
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

  return (
    <article
      className="vm-latex-preview-sheet"
      aria-label="Monochrome resume preview sheet"
    >
      <header className="vm-latex-header">
        <h2 className="vm-latex-name">{profile.full_name}</h2>
        <p className="vm-latex-contact">
          {customization.contactEmail || profile.email} ·{' '}
          {customization.contactPhone || profile.phone} · {profile.location}
        </p>
        {profile.objective && (
          <p className="vm-latex-objective">
            <em>{profile.objective}</em>
          </p>
        )}
      </header>

      <section className="vm-latex-sec">
        <h3 className="vm-latex-sec-title">EDUCATION</h3>
        <div className="vm-latex-row">
          <strong>{profile.institution}</strong>
          <em>{profile.graduation_year}</em>
        </div>
        <div className="vm-latex-row">
          <em>{profile.degree}</em>
          <span>
            <strong>CGPA: {activeCgpa}</strong> ({profile.current_semester})
          </span>
        </div>
        <div className="vm-latex-row" style={{ marginTop: '4px' }}>
          <strong>{profile.inter_institution}</strong>
          <em>{profile.inter_year}</em>
        </div>
        <div className="vm-latex-row">
          <em>
            {profile.inter_board} ({profile.inter_stream})
          </em>
          <strong>Score: {profile.inter_score}</strong>
        </div>
        <div className="vm-latex-row" style={{ marginTop: '4px' }}>
          <strong>{profile.school_institution}</strong>
          <em>{profile.school_year}</em>
        </div>
        <div className="vm-latex-row">
          <em>{profile.school_board}</em>
          <strong>Score: {profile.school_score}</strong>
        </div>
      </section>

      {customization.internshipTitle && (
        <section className="vm-latex-sec">
          <h3 className="vm-latex-sec-title">EXPERIENCE</h3>
          <div className="vm-latex-row">
            <strong>{customization.internshipTitle}</strong>
            <em>{customization.internshipMeta}</em>
          </div>
          <ul className="vm-latex-list">
            <li>{customization.internshipSummary}</li>
            <li>
              <em>Technologies:</em> {customization.internshipTags}
            </li>
          </ul>
        </section>
      )}

      <section className="vm-latex-sec">
        <h3 className="vm-latex-sec-title">PROJECTS</h3>
        {projects.slice(0, 8).map((p) => (
          <div key={p.id} style={{ marginBottom: '6px' }}>
            <div className="vm-latex-row">
              <strong>{p.title}</strong>
              <em>
                {p.category} · {p.period}
              </em>
            </div>
            <ul className="vm-latex-list">
              <li>{p.summary}</li>
              {p.metric && (
                <li>
                  <strong>Outcome / Benchmark:</strong> {p.metric}
                </li>
              )}
              {p.stack && (
                <li>
                  <em>Stack:</em> {p.stack}
                </li>
              )}
            </ul>
          </div>
        ))}
      </section>

      {certificates.length > 0 && (
        <section className="vm-latex-sec">
          <h3 className="vm-latex-sec-title">CERTIFICATIONS &amp; CREDENTIALS</h3>
          <ul className="vm-latex-list">
            {certificates.slice(0, 12).map((c) => (
              <li key={c.id}>
                <strong>{c.title}</strong> — <em>{c.issuer}</em> ({c.issued_date}
                {c.credential_id ? ` · ID: ${c.credential_id}` : ''})
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="vm-latex-foot">
        <em>Generated on {createdDateLabel}</em>
      </footer>
    </article>
  );
};
