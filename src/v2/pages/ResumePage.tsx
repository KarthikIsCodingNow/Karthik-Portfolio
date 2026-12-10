import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PortfolioDataResponse, PublicResumePayload } from '../lib/types';

export function ResumePage() {
  const [publicResume, setPublicResume] = useState<PublicResumePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const autoPrintedRef = useRef(false);

  useEffect(() => {
    let active = true;
    fetch('/data/portfolio.json')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load resume feed');
        return (await res.json()) as PortfolioDataResponse;
      })
      .then((payload) => {
        if (!active) return;
        const customV2 = payload.customizationV2 ?? payload.customization;
        const buildLiveSummary = (): PublicResumePayload['summary_json'] | null => {
          if (!payload.profile) return null;
          const cgpaText =
            payload.profile.current_cgpa !== null && payload.profile.current_cgpa !== undefined
              ? `${payload.profile.current_cgpa.toFixed(2)} / ${payload.profile.cgpa_scale}`
              : 'In Progress';
          return {
            projectCount: payload.projects.length,
            certCount: payload.certificates.length,
            cgpaText,
            generatedAtIso: payload.publicResume?.created_at || new Date().toISOString(),
            generatedAt: payload.publicResume?.created_at || new Date().toISOString(),
            profile: {
              fullName: payload.profile.full_name,
              email: payload.profile.email,
              phone: payload.profile.phone,
              location: payload.profile.location,
              degree: payload.profile.degree,
              institution: payload.profile.institution,
              graduationYear: payload.profile.graduation_year,
              currentCgpa: payload.profile.current_cgpa,
              cgpaScale: payload.profile.cgpa_scale,
              currentSemester: payload.profile.current_semester,
              objective: payload.profile.objective,
              interInstitution: payload.profile.inter_institution,
              interBoard: payload.profile.inter_board,
              interStream: payload.profile.inter_stream,
              interScore: payload.profile.inter_score,
              interYear: payload.profile.inter_year,
              schoolInstitution: payload.profile.school_institution,
              schoolBoard: payload.profile.school_board,
              schoolScore: payload.profile.school_score,
              schoolYear: payload.profile.school_year,
            },
            practice: {
              role: customV2?.copy?.practiceRole ?? 'AI/ML & Computer Vision Intern',
              org: customV2?.copy?.practiceOrg ?? 'Forest Ecology Lab, SRMAP',
              period: customV2?.copy?.practicePeriod ?? '',
              summary: customV2?.copy?.practiceSummary ?? '',
            },
            links: {
              githubUrl: customV2?.links?.githubUrl ?? '',
              linkedinUrl: customV2?.links?.linkedinUrl ?? '',
              websiteUrl: customV2?.links?.websiteUrl ?? '',
            },
            skills: {
              languages: customV2?.skills?.languages ?? '',
              systemsAndWeb: customV2?.skills?.systemsAndWeb ?? '',
              aiAndData: customV2?.skills?.aiAndData ?? '',
              competitiveProgramming: customV2?.skills?.competitiveProgramming ?? '',
            },
            cgpaHistory: payload.cgpaHistory.map((c) => ({
              semesterLabel: c.semester_label,
              sgpa: c.sgpa,
              cgpa: c.cgpa,
              credits: c.credits,
            })),
            projects: payload.projects.map((pr) => ({
              title: pr.title,
              period: pr.period,
              category: pr.category,
              summary: pr.summary,
              stack: pr.stack,
              metric: pr.metric,
              repoUrl: pr.repo_url,
            })),
            certificates: payload.certificates.map((ce) => ({
              title: ce.title,
              kind: ce.kind,
              issuer: ce.issuer,
              issuedDate: ce.issued_date,
              credentialId: ce.credential_id,
            })),
          };
        };

        if (!payload.publicResume) {
          const fallbackSummary = buildLiveSummary();
          setPublicResume(
            fallbackSummary
              ? {
                  id: 0,
                  version_label: 'Live',
                  created_date_label: new Date().toLocaleDateString(),
                  summary_json: fallbackSummary,
                  created_at: new Date().toISOString(),
                }
              : null
          );
          return;
        }
        const rawSummary = payload.publicResume.summary_json as unknown;
        let parsedSummary: PublicResumePayload['summary_json'] | null = null;
        if (typeof rawSummary === 'string') {
          try {
            parsedSummary = JSON.parse(rawSummary) as PublicResumePayload['summary_json'];
          } catch {
            parsedSummary = null;
          }
        } else if (rawSummary && typeof rawSummary === 'object') {
          parsedSummary = rawSummary as PublicResumePayload['summary_json'];
        }
        if (!parsedSummary || !parsedSummary.profile) {
          parsedSummary = buildLiveSummary();
        }
        setPublicResume(
          parsedSummary
            ? { ...payload.publicResume, summary_json: parsedSummary }
            : null
        );
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load resume');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (loading || !publicResume || autoPrintedRef.current) return;
    const shouldPrint = new URLSearchParams(window.location.search).get('print') === '1';
    if (!shouldPrint) return;
    autoPrintedRef.current = true;
    const timer = window.setTimeout(() => {
      window.print();
    }, 280);
    return () => window.clearTimeout(timer);
  }, [loading, publicResume]);

  if (loading) {
    return (
      <div className="resume-page-shell">
        <div className="resume-toolbar no-print">
          <span className="mono">LOADING RESUME SNAPSHOT...</span>
        </div>
      </div>
    );
  }

  if (error || !publicResume?.summary_json) {
    return (
      <div className="resume-page-shell">
        <div className="resume-toolbar no-print">
          <Link to="/" className="mono-pill-btn">
            ← Back to Portfolio
          </Link>
          <Link to="/admin/resume" className="mono-pill-btn">
            Open Resume Studio
          </Link>
        </div>
        <div className="resume-a4-sheet">
          <h1>No Public Resume Snapshot Published</h1>
          <p>
            {error
              ? error
              : 'Generate and publish a resume snapshot from the Admin Vault Resume Studio to expose the printable A4 PDF.'}
          </p>
        </div>
      </div>
    );
  }

  const s = publicResume.summary_json;
  const p = s.profile;

  return (
    <div className="resume-page-shell">
      <div className="resume-toolbar no-print">
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Link to="/" className="mono-pill-btn">
            ← Portfolio
          </Link>
          <span className="mono">
            SNAPSHOT {publicResume.version_label} · {publicResume.created_date_label}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="mono-pill-btn primary"
            onClick={() => window.print()}
          >
            Download PDF
          </button>
          <a
            href="/resume.tex"
            download={`karthikeya-ganugula-resume-${publicResume.version_label}.tex`}
            className="mono-pill-btn"
          >
            Download .tex
          </a>
        </div>
      </div>

      <article className="resume-a4-sheet">
        <header>
          <h1>{p.fullName}</h1>
          <div style={{ fontSize: '9.2pt', color: '#333333' }}>
            {[p.location, p.email, p.phone].filter(Boolean).join(' · ')}
          </div>
          <div style={{ fontSize: '8.8pt', color: '#333333', marginTop: '2px' }}>
            {[s.links.githubUrl, s.links.linkedinUrl, s.links.websiteUrl].filter(Boolean).join(' · ')}
          </div>
        </header>

        {p.objective && (
          <section className="resume-a4-section">
            <h2>Summary</h2>
            <p style={{ margin: 0 }}>{p.objective}</p>
          </section>
        )}

        <section className="resume-a4-section">
          <h2>Education</h2>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
            <span>{p.institution}</span>
            <span>{p.graduationYear}</span>
          </div>
          <div>
            {p.degree}
            {p.currentCgpa !== null ? ` · CGPA: ${p.currentCgpa.toFixed(2)}/${p.cgpaScale}` : ''}
            {p.currentSemester ? ` (${p.currentSemester})` : ''}
          </div>
          {p.interInstitution && (
            <div style={{ marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
              <span>
                <strong>{p.interInstitution}</strong> ({p.interBoard}) — {p.interScore}
              </span>
              <span>{p.interYear}</span>
            </div>
          )}
          {p.schoolInstitution && (
            <div style={{ marginTop: '2px', display: 'flex', justifyContent: 'space-between' }}>
              <span>
                <strong>{p.schoolInstitution}</strong> ({p.schoolBoard}) — {p.schoolScore}
              </span>
              <span>{p.schoolYear}</span>
            </div>
          )}
        </section>

        {s.practice?.role && (
          <section className="resume-a4-section">
            <h2>Experience</h2>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>
                {s.practice.role} — {s.practice.org}
              </span>
              <span>{s.practice.period}</span>
            </div>
            <p style={{ margin: '3px 0 0' }}>{s.practice.summary}</p>
          </section>
        )}

        <section className="resume-a4-section">
          <h2>Engineering Projects</h2>
          {s.projects.map((proj, idx) => (
            <div key={`${proj.title}-${idx}`} style={{ marginBottom: '7px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>{proj.title}</span>
                <span>{proj.period}</span>
              </div>
              <div style={{ fontSize: '8.8pt', fontStyle: 'italic', color: '#333333' }}>
                {proj.stack}
                {proj.metric ? ` · ${proj.metric}` : ''}
              </div>
              <p style={{ margin: '2px 0 0' }}>{proj.summary}</p>
            </div>
          ))}
        </section>

        <section className="resume-a4-section">
          <h2>Technical Skills &amp; Competitive Programming</h2>
          <div>
            <strong>Languages:</strong> {s.skills.languages}
          </div>
          <div>
            <strong>Systems &amp; Web:</strong> {s.skills.systemsAndWeb}
          </div>
          <div>
            <strong>AI &amp; Data:</strong> {s.skills.aiAndData}
          </div>
          <div>
            <strong>Competitive:</strong> {s.skills.competitiveProgramming}
          </div>
        </section>

        {s.certificates.length > 0 && (
          <section className="resume-a4-section">
            <h2>Credentials &amp; Certifications</h2>
            <ul style={{ margin: 0, paddingLeft: '16px' }}>
              {s.certificates.map((c, idx) => (
                <li key={`${c.title}-${idx}`}>
                  <strong>{c.title}</strong> — {c.issuer} ({c.issuedDate})
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </div>
  );
}
