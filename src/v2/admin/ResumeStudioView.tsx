import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { ResumeSnapshotItem } from '../lib/types';

interface ResumeStudioViewProps {
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function ResumeStudioView({ onFeedback }: ResumeStudioViewProps) {
  const [snapshots, setSnapshots] = useState<ResumeSnapshotItem[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [viewMode, setViewMode] = useState<'sheet' | 'latex'>('sheet');
  const [busy, setBusy] = useState(false);

  const loadSnapshots = async () => {
    const resp = await apiRequest<{ snapshots: ResumeSnapshotItem[] }>('/api/admin/resume-snapshots');
    setSnapshots(resp.snapshots);
    setSelectedIdx(0);
  };

  useEffect(() => {
    void loadSnapshots().catch((err) => {
      onFeedback(err instanceof Error ? err.message : 'Failed to load snapshots', true);
    });
  }, []);

  const handleGenerate = async () => {
    setBusy(true);
    try {
      const resp = await apiRequest<{ snapshots: ResumeSnapshotItem[] }>(
        '/api/admin/resume-snapshots/generate',
        { method: 'POST' }
      );
      setSnapshots(resp.snapshots);
      setSelectedIdx(0);
      onFeedback('Compiled fresh LaTeX & structured resume snapshot (retaining max 2 versions).');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Generation failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handlePublishToggle = async (snap: ResumeSnapshotItem) => {
    setBusy(true);
    try {
      const resp = await apiRequest<{ snapshots: ResumeSnapshotItem[] }>(
        `/api/admin/resume-snapshots/${snap.id}/publish`,
        {
          method: 'POST',
          body: JSON.stringify({ isPublic: !snap.is_public }),
        }
      );
      setSnapshots(resp.snapshots);
      onFeedback(!snap.is_public ? 'Snapshot published to /resume and /resume.tex.' : 'Snapshot unpublished.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Publish failed', true);
    } finally {
      setBusy(false);
    }
  };

  const active = snapshots[selectedIdx] ?? null;
  const activeHasProfile = Boolean(active?.summary && active.summary.profile);

  const downloadTex = () => {
    if (!active) return;
    const blob = new Blob([active.latex_source], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resume-${active.version_label}.tex`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="admin-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div>
            <span className="mono">SERVER-SIDE LATEX COMPILER · MAX 2 SNAPSHOTS</span>
            <h2 className="project-card-title" style={{ marginTop: '4px' }}>
              LaTeX &amp; Print-Ready Resume Studio
            </h2>
          </div>
          <button type="button" className="mono-pill-btn primary" disabled={busy} onClick={handleGenerate}>
            {busy ? 'Compiling...' : 'Generate New Snapshot'}
          </button>
        </div>

        {snapshots.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '16px' }}>
            {snapshots.map((snap, idx) => (
              <button
                key={snap.id}
                type="button"
                className={`mono-pill-btn ${selectedIdx === idx ? 'primary' : ''}`}
                onClick={() => setSelectedIdx(idx)}
              >
                {idx === 0 ? 'Current' : 'Previous'} · {snap.version_label}{' '}
                {snap.is_public ? '(PUBLIC)' : ''}
              </button>
            ))}
          </div>
        )}
      </div>

      {!active ? (
        <div className="admin-card">
          <p className="mono">No snapshots generated yet. Click "Generate New Snapshot" above.</p>
        </div>
      ) : (
        <div className="admin-card">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '10px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className={`mono-pill-btn ${viewMode === 'sheet' ? 'primary' : ''}`}
                onClick={() => setViewMode('sheet')}
              >
                Structured A4 Sheet
              </button>
              <button
                type="button"
                className={`mono-pill-btn ${viewMode === 'latex' ? 'primary' : ''}`}
                onClick={() => setViewMode('latex')}
              >
                Raw .tex Source
              </button>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="mono-pill-btn" onClick={downloadTex}>
                Download .tex
              </button>
              <button type="button" className="mono-pill-btn" onClick={() => window.print()}>
                Print A4
              </button>
              <button
                type="button"
                className="mono-pill-btn primary"
                disabled={busy}
                onClick={() => handlePublishToggle(active)}
              >
                {active.is_public ? 'Unpublish from /resume' : 'Publish to /resume'}
              </button>
            </div>
          </div>

          {viewMode === 'latex' || !activeHasProfile ? (
            <pre className="latex-pre">{active.latex_source}</pre>
          ) : (
            <div className="resume-a4-sheet">
              <h1>{active.summary.profile.fullName}</h1>
              <div style={{ fontSize: '9.2pt' }}>
                {[active.summary.profile.location, active.summary.profile.email, active.summary.profile.phone]
                  .filter(Boolean)
                  .join(' · ')}
              </div>

              <div className="resume-a4-section">
                <h2>Education</h2>
                <div>
                  <strong>{active.summary.profile.institution}</strong> ({active.summary.profile.graduationYear})
                </div>
                <div>
                  {active.summary.profile.degree} · CGPA:{' '}
                  {active.summary.profile.currentCgpa?.toFixed(2) ?? '—'}/{active.summary.profile.cgpaScale}
                </div>
              </div>

              <div className="resume-a4-section">
                <h2>Experience</h2>
                <div>
                  <strong>{active.summary.practice.role}</strong> — {active.summary.practice.org} (
                  {active.summary.practice.period})
                </div>
                <p style={{ margin: '4px 0 0' }}>{active.summary.practice.summary}</p>
              </div>

              <div className="resume-a4-section">
                <h2>Projects ({active.summary.projects.length})</h2>
                {active.summary.projects.map((p, i) => (
                  <div key={`${p.title}-${i}`} style={{ marginBottom: '6px' }}>
                    <strong>{p.title}</strong> ({p.period}) — <em>{p.stack}</em>
                    <div>{p.summary}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
