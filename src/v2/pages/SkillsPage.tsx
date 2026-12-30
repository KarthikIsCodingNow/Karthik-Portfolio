import { Minimap } from '../components/Minimap';
import { usePortfolioData } from '../lib/usePortfolioData';

function splitCsv(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function SkillsPage() {
  const { loading, customization } = usePortfolioData();
  const achievements =
    customization.skills.achievements && customization.skills.achievements.length > 0
      ? customization.skills.achievements
      : customization.skills.competitiveProgramming
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((text, idx) => ({ id: `ach-${idx}`, text, imageUrl: '', linkUrl: '', linkLabel: '' }));

  const langLabel = customization.skills.categoryLabels?.languages?.trim() || 'Languages';
  const fsLabel = customization.skills.categoryLabels?.fullStack?.trim() || 'Full Stack & Tools';
  const mlLabel = customization.skills.categoryLabels?.coreMl?.trim() || 'Core + ML';

  return (
    <main id="main-content" className="subpage-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Minimap mode="routes" />

      <div className="projects-list-container">
        <header className="subpage-header">
          <span className="mono" style={{ color: 'var(--gray11)' }}>
            {customization.copy.skillsEyebrow}
          </span>
          <h1 className="subpage-title">{customization.copy.skillsHeading}</h1>
        </header>

        {loading ? (
          <p className="mono">LOADING TECHNICAL STACK...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="craft-grid-3">
              <div className="craft-card">
                <span className="mono" style={{ color: 'var(--color-red)', fontWeight: 500 }}>
                  01 // {langLabel.toUpperCase()}
                </span>
                <div className="tag-row">
                  {splitCsv(customization.skills.languages).map((item) => (
                    <span key={item} className="folio-tag">
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="craft-card">
                <span className="mono" style={{ color: 'var(--color-red)', fontWeight: 500 }}>
                  02 // {fsLabel.toUpperCase()}
                </span>
                <div className="tag-row">
                  {splitCsv(customization.skills.systemsAndWeb).map((item) => (
                    <span key={item} className="folio-tag">
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="craft-card">
                <span className="mono" style={{ color: 'var(--color-red)', fontWeight: 500 }}>
                  03 // {mlLabel.toUpperCase()}
                </span>
                <div className="tag-row">
                  {splitCsv(customization.skills.aiAndData).map((item) => (
                    <span key={item} className="folio-tag">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="craft-card">
              <span className="mono" style={{ color: 'var(--color-red)', fontWeight: 500 }}>
                04 // ACHIEVEMENTS &amp; RECORDS
              </span>
              <div className="skills-achievements-list" style={{ marginTop: 12 }}>
                {achievements.map((ach) => (
                  <article
                    key={ach.id}
                    className={`skills-achievement-card${ach.imageUrl?.trim() ? ' has-media' : ''}`}
                  >
                    <div className="skills-achievement-text-col">
                      <p className="skills-achievement-text">{ach.text}</p>
                      {ach.linkUrl?.trim() && (
                        <a
                          href={ach.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="skills-achievement-link"
                        >
                          {ach.linkLabel?.trim() || 'View proof / details'} ↗
                        </a>
                      )}
                    </div>
                    {ach.imageUrl?.trim() && (
                      <div className="skills-achievement-media-col">
                        <img
                          src={ach.imageUrl}
                          alt={ach.text.slice(0, 64)}
                          className="skills-achievement-img"
                        />
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
