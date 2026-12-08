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
  const achievements = customization.skills.competitiveProgramming
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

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
                  01 // LANGUAGES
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
                  02 // FULL-STACK &amp; TOOLS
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
                  03 // AI / ML &amp; CORE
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
                04 // ACHIEVEMENTS &amp; MILESTONES
              </span>
              <ul style={{ margin: '4px 0 0', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {achievements.map((item) => (
                  <li key={item} style={{ lineHeight: 1.55 }}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
