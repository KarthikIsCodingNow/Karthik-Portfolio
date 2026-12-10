import { useMemo, useState } from 'react';
import { Minimap } from '../components/Minimap';
import type { CertificateItem } from '../lib/types';
import { usePortfolioData } from '../lib/usePortfolioData';

export function CredentialsPage() {
  const { data, loading, customization } = usePortfolioData();
  const [filter, setFilter] = useState<'all' | 'certificate' | 'badge'>('all');
  const [lightbox, setLightbox] = useState<CertificateItem | null>(null);

  const certificates = data?.certificates ?? [];
  const filtered = useMemo(() => {
    if (filter === 'all') return certificates;
    return certificates.filter((c) => c.kind === filter);
  }, [certificates, filter]);

  return (
    <main id="main-content" className="subpage-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Minimap mode="routes" />

      <div className="projects-list-container">
        <header className="subpage-header">
          <span className="mono" style={{ color: 'var(--gray11)' }}>
            {customization.copy.credentialsEyebrow}
          </span>
          <h1 className="subpage-title">Certifications &amp; Digital Badges</h1>
          <div className="filter-tabs" role="tablist" aria-label="Filter credentials">
            {(['all', 'certificate', 'badge'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filter === tab}
                className={`filter-tab-btn ${filter === tab ? 'active' : ''}`}
                onClick={() => setFilter(tab)}
              >
                {tab === 'all' ? 'All' : tab === 'certificate' ? 'Certificates' : 'Badges'}
              </button>
            ))}
          </div>
        </header>

        {loading ? (
          <p className="mono">LOADING CREDENTIALS...</p>
        ) : (
          <div className="craft-grid-2">
            {filtered.map((cert) => (
              <article key={cert.id} className="craft-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                  <div>
                    <span className="mono" style={{ color: 'var(--gray11)', fontSize: '0.72rem' }}>
                      {cert.kind.toUpperCase()} · {cert.issued_date}
                    </span>
                    <h2 style={{ margin: '6px 0 4px', fontSize: '1.25rem', letterSpacing: '-0.02em' }}>
                      {cert.title}
                    </h2>
                    <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--gray11)' }}>
                      {cert.issuer}
                      {cert.credential_id ? ` · ${cert.credential_id}` : ''}
                    </div>
                  </div>
                </div>

                {cert.logo_name &&
                  (cert.file_name ? (
                    <button
                      type="button"
                      className="cert-preview-btn"
                      onClick={() => setLightbox(cert)}
                      aria-label={`Open ${cert.title} PDF`}
                      title="Click to open certificate PDF"
                    >
                      <img
                        src={`/media/logos/${cert.logo_name}`}
                        alt={`${cert.title} preview`}
                        className="cert-preview-img"
                      />
                    </button>
                  ) : (
                    <div className="cert-preview-btn" style={{ cursor: 'default' }}>
                      <img
                        src={`/media/logos/${cert.logo_name}`}
                        alt={`${cert.title} preview`}
                        className="cert-preview-img"
                      />
                    </div>
                  ))}

                {cert.description && (
                  <p style={{ margin: 0, color: 'var(--gray11)', fontSize: '0.94rem', lineHeight: 1.55 }}>
                    {cert.description}
                  </p>
                )}

                {cert.skills && (
                  <div className="tag-row">
                    {cert.skills
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((skill) => (
                        <span key={skill} className="folio-tag">
                          {skill}
                        </span>
                      ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', flexWrap: 'wrap' }}>
                  {cert.credential_url && (
                    <a
                      href={cert.credential_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mono-pill-btn"
                    >
                      Verify ↗
                    </a>
                  )}
                  {cert.file_name && (
                    <button
                      type="button"
                      className="mono-pill-btn primary"
                      onClick={() => setLightbox(cert)}
                    >
                      Inspect Document
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {lightbox && lightbox.file_name && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <span className="mono" style={{ color: 'var(--gray11)' }}>
                  {lightbox.issuer}
                </span>
                <h3 style={{ margin: '4px 0 0', fontSize: '1.3rem' }}>{lightbox.title}</h3>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <a
                  href={`/media/certificates/${lightbox.file_name}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mono-pill-btn"
                >
                  Open Tab ↗
                </a>
                <button
                  type="button"
                  className="modal-close-circle"
                  aria-label="Close document"
                  onClick={() => setLightbox(null)}
                >
                  ×
                </button>
              </div>
            </div>
            {lightbox.file_mime === 'application/pdf' ? (
              <iframe
                title={lightbox.title}
                src={`/media/certificates/${lightbox.file_name}`}
                className="modal-pdf-frame"
              />
            ) : (
              <img
                src={`/media/certificates/${lightbox.file_name}`}
                alt={lightbox.title}
                className="modal-media-preview"
              />
            )}
          </div>
        </div>
      )}
    </main>
  );
}
