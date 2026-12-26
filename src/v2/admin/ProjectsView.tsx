import React, { useState } from 'react';
import { apiRequest } from '../lib/api';
import type { ProjectItem } from '../lib/types';
import { ReorderModal } from './ReorderModal';
import { ClipboardFileZone } from '../../components/ClipboardFileZone';

interface ProjectsViewProps {
  projects: ProjectItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

const EMPTY_FORM = {
  title: '',
  period: '',
  category: '',
  summary: '',
  stack: '',
  metric: '',
  repo_url: '',
};

export function ProjectsView({ projects, onRefresh, onFeedback }: ProjectsViewProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageUpload, setImageUpload] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [reorderOpen, setReorderOpen] = useState(false);

  const startEdit = (p: ProjectItem) => {
    setEditingId(p.id);
    setForm({
      title: p.title,
      period: p.period,
      category: p.category,
      summary: p.summary,
      stack: p.stack,
      metric: p.metric,
      repo_url: p.repo_url,
    });
    setImageUpload(null);
    setRemoveImage(false);
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setImageUpload(null);
    setRemoveImage(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.set('title', form.title);
      fd.set('period', form.period);
      fd.set('category', form.category);
      fd.set('summary', form.summary);
      fd.set('stack', form.stack);
      fd.set('metric', form.metric);
      fd.set('repo_url', form.repo_url);
      if (imageUpload) fd.set('image', imageUpload);
      if (editingId !== null && removeImage) fd.set('removeImage', 'true');

      if (editingId === null) {
        await apiRequest('/api/admin/projects', { method: 'POST', body: fd });
        onFeedback('Project added.');
      } else {
        await apiRequest(`/api/admin/projects/${editingId}`, { method: 'PATCH', body: fd });
        onFeedback('Project updated.');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Project save failed', true);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/admin/projects/${id}`, { method: 'DELETE' });
      if (editingId === id) resetForm();
      await onRefresh();
      onFeedback('Project deleted.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Project delete failed', true);
    }
  };

  const handleToggleStatus = async (
    p: ProjectItem,
    patch: { published?: number; featured?: number }
  ) => {
    try {
      await apiRequest(`/api/admin/projects/${p.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await onRefresh();
      onFeedback('Project status updated.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Status update failed', true);
    }
  };

  const editingItem = editingId ? projects.find((p) => p.id === editingId) : null;

  return (
    <div>
      <form onSubmit={handleSubmit} className="admin-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h2 className="project-card-title">
            {editingId ? 'Edit Engineering Project' : 'Add Engineering Project'}
          </h2>
          {editingId && (
            <button type="button" className="mono-pill-btn" onClick={resetForm}>
              Cancel Edit
            </button>
          )}
        </div>

        <div className="admin-form-grid">
          <div className="admin-field">
            <label>Title</label>
            <input className="admin-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="admin-field">
            <label>Period</label>
            <input className="admin-input" value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} placeholder="2025" />
          </div>
          <div className="admin-field">
            <label>Category</label>
            <input className="admin-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="DISTRIBUTED SYSTEMS" />
          </div>
          <div className="admin-field">
            <label>Outcome Metric</label>
            <input className="admin-input" value={form.metric} onChange={(e) => setForm({ ...form, metric: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Tech Stack (comma-separated)</label>
            <input className="admin-input" value={form.stack} onChange={(e) => setForm({ ...form, stack: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>GitHub / Repository URL</label>
            <input type="url" className="admin-input" value={form.repo_url} onChange={(e) => setForm({ ...form, repo_url: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Architecture &amp; Summary</label>
            <textarea rows={3} className="admin-textarea" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} required />
          </div>
          <div className="admin-field full">
            <label>Cover Media (PNG / JPG / WebP, max 4MB)</label>
            <ClipboardFileZone
              accept="image/png,image/jpeg,image/webp"
              onFiles={(files) => {
                if (files[0]) {
                  setImageUpload(files[0]);
                  setRemoveImage(false);
                }
              }}
              onError={(msg) => onFeedback(msg, true)}
            >
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setImageUpload(e.target.files?.[0] ?? null)}
              />
              {imageUpload && (
                <span className="mono" style={{ fontSize: '0.72rem' }}>
                  Selected: {imageUpload.name}
                </span>
              )}
            </ClipboardFileZone>
            {editingItem?.image_name && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                <input type="checkbox" checked={removeImage} onChange={(e) => setRemoveImage(e.target.checked)} />
                <span>Remove existing cover image ({editingItem.image_name})</span>
              </label>
            )}
          </div>
        </div>

        <div style={{ marginTop: '14px' }}>
          <button type="submit" className="mono-pill-btn primary">
            {editingId ? 'Save Project' : 'Create Project'}
          </button>
        </div>
      </form>

      <div className="admin-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h2 className="project-card-title">Projects Ledger ({projects.length})</h2>
          {projects.length > 1 && (
            <button type="button" className="mono-pill-btn" onClick={() => setReorderOpen(true)}>
              Reorder Projects
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {projects.map((p) => (
            <div
              key={p.id}
              style={{
                padding: '14px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '14px',
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '4px' }}>
                  <span className="mono" style={{ color: 'var(--color-accent)' }}>
                    {p.category || 'SYSTEM'} · {p.period}
                  </span>
                  <span
                    className="mono"
                    style={{
                      fontSize: '0.65rem',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      background: (p.published ?? 1) === 1 ? 'rgba(34, 197, 94, 0.14)' : 'rgba(245, 158, 11, 0.18)',
                      color: (p.published ?? 1) === 1 ? '#15803d' : '#b45309',
                    }}
                  >
                    {(p.published ?? 1) === 1 ? 'PUBLISHED' : 'DRAFT'}
                  </span>
                  {(p.featured ?? 0) === 1 && (
                    <span
                      className="mono"
                      style={{
                        fontSize: '0.65rem',
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: 'var(--color-accent)',
                        color: 'var(--color-ink)',
                      }}
                    >
                      FEATURED
                    </span>
                  )}
                </div>
                <div style={{ fontWeight: 600, fontSize: '1.05rem' }}>{p.title}</div>
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--color-ink-muted)' }}>
                  {p.stack} {p.image_name ? `· Media: ${p.image_name}` : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="mono-pill-btn"
                  onClick={() => void handleToggleStatus(p, { published: (p.published ?? 1) === 1 ? 0 : 1 })}
                >
                  {(p.published ?? 1) === 1 ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  type="button"
                  className="mono-pill-btn"
                  onClick={() => void handleToggleStatus(p, { featured: (p.featured ?? 0) === 1 ? 0 : 1 })}
                >
                  {(p.featured ?? 0) === 1 ? 'Unfeature' : 'Feature'}
                </button>
                <button type="button" className="mono-pill-btn" onClick={() => startEdit(p)}>
                  Edit
                </button>
                <button type="button" className="mono-pill-btn" onClick={() => handleDelete(p.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {reorderOpen && (
        <ReorderModal
          title="Reorder Engineering Projects"
          items={projects.map((p) => ({
            id: p.id,
            title: p.title,
            subtitle: `${p.category || 'PROJECT'} · ${p.period}`,
          }))}
          onClose={() => setReorderOpen(false)}
          onSave={async (orderedIds) => {
            await apiRequest('/api/admin/projects/reorder', {
              method: 'PATCH',
              body: JSON.stringify({ orderedIds }),
            });
            await onRefresh();
            onFeedback('Projects order updated.');
          }}
        />
      )}
    </div>
  );
}
