import { useEffect, useState } from 'react';
import { Minimap } from '../components/Minimap';
import type { ProjectItem } from '../lib/types';
import { usePortfolioData } from '../lib/usePortfolioData';

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/+-*';

function useScrambleText(target: string, delayMs: number): string {
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(target);
      return;
    }

    let frame = 0;
    const totalIterations = 10;
    let intervalId: number | undefined;

    const startTimeout = window.setTimeout(() => {
      intervalId = window.setInterval(() => {
        frame++;
        const progress = frame / totalIterations;
        const resolvedCount = Math.floor(progress * target.length);
        const scrambled = target
          .split('')
          .map((ch, idx) => {
            if (ch === ' ' || idx < resolvedCount) return ch;
            return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
          })
          .join('');
        setDisplay(scrambled);
        if (frame >= totalIterations) {
          window.clearInterval(intervalId);
          setDisplay(target);
        }
      }, 33); // ~30fps
    }, delayMs);

    return () => {
      window.clearTimeout(startTimeout);
      window.clearInterval(intervalId);
    };
  }, [target, delayMs]);

  return display;
}

function ScrambleProjectRow({
  project,
  index,
  onSelect,
}: {
  project: ProjectItem;
  index: number;
  onSelect: () => void;
}) {
  const scrambledTitle = useScrambleText(project.title, index * 50);
  const scrambledPeriod = useScrambleText(project.period || project.category, index * 50);

  return (
    <div className="project-scramble-item">
      <button type="button" className="project-scramble-row" onClick={onSelect}>
        <div>
          <div style={{ fontSize: '1.15rem', fontWeight: 500, letterSpacing: '-0.02em' }}>
            {scrambledTitle}
          </div>
          <div className="mono" style={{ color: 'var(--gray11)', fontSize: '0.74rem', marginTop: '4px' }}>
            {project.category} {project.metric ? `· ${project.metric}` : ''}
          </div>
        </div>
        <div className="mono" style={{ color: 'var(--gray11)', textAlign: 'right' }}>
          {scrambledPeriod}
        </div>
      </button>
      <div
        className="project-rule-wipe"
        style={{ animationDelay: `${index * 0.08}s` }}
      />
    </div>
  );
}

export function ProjectsPage() {
  const { data, loading, customization } = usePortfolioData();
  const [selected, setSelected] = useState<ProjectItem | null>(null);
  const projects = data?.projects ?? [];

  return (
    <main id="main-content" className="subpage-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Minimap mode="routes" />

      <div className="projects-list-container">
        <header className="subpage-header">
          <span className="mono" style={{ color: 'var(--gray11)' }}>
            {customization.copy.projectsEyebrow}
          </span>
          <h1 className="subpage-title">{customization.copy.projectsHeading}</h1>
          <p className="subpage-subtitle">
            Select any system to inspect full architecture, technology stack, impact metrics, and repository links.
          </p>
        </header>

        {loading ? (
          <p className="mono">DECODING PROJECT INDEX...</p>
        ) : (
          <div>
            {projects.map((proj, idx) => (
              <ScrambleProjectRow
                key={proj.id}
                project={proj}
                index={idx}
                onSelect={() => setSelected(proj)}
              />
            ))}
          </div>
        )}
      </div>

      {selected && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelected(null)}
        >
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', marginBottom: '16px' }}>
              <div>
                <span className="mono" style={{ color: 'var(--gray11)' }}>
                  {selected.category} · {selected.period}
                </span>
                <h2 style={{ margin: '6px 0 0', fontSize: '1.65rem', letterSpacing: '-0.02em' }}>
                  {selected.title}
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-circle"
                aria-label="Close project details"
                onClick={() => setSelected(null)}
              >
                ×
              </button>
            </div>

            {selected.image_name && (
              <img
                src={`/media/projects/${selected.image_name}`}
                alt={selected.title}
                className="modal-media-preview"
                style={{ marginBottom: '16px' }}
              />
            )}

            <p style={{ lineHeight: 1.65, marginBottom: '14px' }}>{selected.summary}</p>

            {selected.metric && (
              <p className="mono" style={{ marginBottom: '14px' }}>
                IMPACT: {selected.metric}
              </p>
            )}

            <div className="tag-row" style={{ marginBottom: '18px' }}>
              {selected.stack
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean)
                .map((tech) => (
                  <span key={tech} className="folio-tag">
                    {tech}
                  </span>
                ))}
            </div>

            {selected.repo_url && (
              <a
                href={selected.repo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mono-pill-btn primary"
              >
                Open Repository / Live Link ↗
              </a>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
