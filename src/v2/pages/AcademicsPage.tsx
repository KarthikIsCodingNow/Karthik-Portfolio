import { useState } from 'react';
import { Minimap } from '../components/Minimap';
import { usePortfolioData } from '../lib/usePortfolioData';

export function AcademicsPage() {
  const { data, loading, customization } = usePortfolioData();
  const [showSemesters, setShowSemesters] = useState(false);

  const profile = data?.profile;
  const cgpaHistory = data?.cgpaHistory ?? [];

  return (
    <main id="main-content" className="subpage-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Minimap mode="routes" />

      <div className="projects-list-container">
        <header className="subpage-header">
          <span className="mono" style={{ color: 'var(--gray11)' }}>
            {customization.copy.academicsEyebrow} &amp; {customization.copy.practiceEyebrow}
          </span>
          <h1 className="subpage-title">{customization.copy.academicsHeading}</h1>
          <p className="subpage-subtitle">{profile?.objective || customization.copy.heroSubtitle}</p>
        </header>

        {loading ? (
          <p className="mono">LOADING ACADEMIC LEDGER...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Featured Work Experience Card */}
            <section className="craft-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <span className="mono" style={{ color: 'var(--color-orange)', fontWeight: 600 }}>
                  {customization.copy.practiceEyebrow.toUpperCase()}
                </span>
                <span className="mono" style={{ color: 'var(--gray11)' }}>
                  {customization.copy.practicePeriod}
                </span>
              </div>
              <h2 style={{ margin: 0, fontSize: '1.45rem', letterSpacing: '-0.02em' }}>
                {customization.copy.practiceRole} — {customization.copy.practiceOrg}
              </h2>
              <p style={{ margin: 0, lineHeight: 1.65, color: 'var(--gray11)' }}>
                {customization.copy.practiceSummary}
              </p>
              {customization.assets.bannerUrl && (
                <img
                  src={customization.assets.bannerUrl}
                  alt="Research internship visual"
                  className="modal-media-preview"
                />
              )}
            </section>

            {/* Education 3-Card Specimen Grid */}
            <div className="academics-grid">
              <div className="academic-cell">
                <span className="mono" style={{ color: 'var(--color-blue)', fontWeight: 500 }}>
                  UNDERGRADUATE // {profile?.graduation_year || '2024 – 2028'}
                </span>
                <h3 className="project-card-title">{profile?.degree}</h3>
                <p style={{ margin: 0, color: 'var(--gray11)' }}>{profile?.institution}</p>
                {profile?.current_cgpa !== null && profile?.current_cgpa !== undefined ? (
                  <div className="cgpa-hero-num" style={{ marginTop: '6px' }}>
                    {profile.current_cgpa.toFixed(2)}
                    <span className="mono" style={{ fontSize: '0.85rem', color: 'var(--gray11)' }}>
                      {' '}
                      / {profile.cgpa_scale}
                    </span>
                  </div>
                ) : (
                  <div className="mono" style={{ marginTop: '6px' }}>
                    {profile?.current_semester || '2024 – 2028 Batch'}
                  </div>
                )}
                {cgpaHistory.length > 0 && (
                  <button
                    type="button"
                    className="mono-pill-btn"
                    style={{ alignSelf: 'flex-start', marginTop: '6px' }}
                    onClick={() => setShowSemesters((v) => !v)}
                  >
                    {showSemesters ? 'Hide Semester Ledger' : `Semester Ledger (${cgpaHistory.length})`}
                  </button>
                )}
              </div>

              <div className="academic-cell">
                <span className="mono" style={{ color: 'var(--gray11)' }}>
                  SENIOR SECONDARY // CLASS XII
                </span>
                <h3 className="project-card-title">{profile?.inter_institution}</h3>
                <p style={{ margin: 0, color: 'var(--gray11)' }}>
                  {profile?.inter_board} · {profile?.inter_stream}
                </p>
                <div className="cgpa-hero-num" style={{ marginTop: '6px' }}>
                  {profile?.inter_score}
                </div>
                <span className="mono" style={{ color: 'var(--gray11)' }}>
                  {profile?.inter_year}
                </span>
              </div>

              <div className="academic-cell">
                <span className="mono" style={{ color: 'var(--gray11)' }}>
                  SECONDARY // CLASS X
                </span>
                <h3 className="project-card-title">{profile?.school_institution}</h3>
                <p style={{ margin: 0, color: 'var(--gray11)' }}>{profile?.school_board}</p>
                <div className="cgpa-hero-num" style={{ marginTop: '6px' }}>
                  {profile?.school_score}
                </div>
                <span className="mono" style={{ color: 'var(--gray11)' }}>
                  {profile?.school_year}
                </span>
              </div>
            </div>

            {showSemesters && cgpaHistory.length > 0 && (
              <div className="craft-card" style={{ overflowX: 'auto' }}>
                <table className="cgpa-history-table">
                  <thead>
                    <tr>
                      <th>Semester</th>
                      <th>SGPA</th>
                      <th>CGPA</th>
                      <th>Credits</th>
                      <th>Term</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cgpaHistory.map((row) => (
                      <tr key={row.id}>
                        <td className="mono">{row.semester_label}</td>
                        <td>{row.sgpa.toFixed(2)}</td>
                        <td>
                          <strong>{row.cgpa.toFixed(2)}</strong>
                        </td>
                        <td>{row.credits ?? '—'}</td>
                        <td className="mono">{row.recorded_date || '—'}</td>
                        <td style={{ color: 'var(--gray11)' }}>{row.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
