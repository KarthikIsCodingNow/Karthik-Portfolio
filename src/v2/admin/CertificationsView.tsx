import React, { useState } from 'react';
import { apiRequest } from '../lib/api';
import type { CertificateItem } from '../lib/types';
import { ReorderModal } from './ReorderModal';
import { ClipboardFileZone } from '../../components/ClipboardFileZone';

interface CertificationsViewProps {
  certificates: CertificateItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

const EMPTY_FORM = {
  title: '',
  kind: 'certificate' as 'certificate' | 'badge',
  issuer: '',
  issued_date: '',
  credential_id: '',
  credential_url: '',
  description: '',
  skills: '',
};

export function CertificationsView({ certificates, onRefresh, onFeedback }: CertificationsViewProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fileUpload, setFileUpload] = useState<File | null>(null);
  const [logoUpload, setLogoUpload] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [removeLogo, setRemoveLogo] = useState(false);
  const [reorderOpen, setReorderOpen] = useState(false);

  const startEdit = (item: CertificateItem) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      kind: item.kind,
      issuer: item.issuer,
      issued_date: item.issued_date,
      credential_id: item.credential_id,
      credential_url: item.credential_url,
      description: item.description,
      skills: item.skills,
    });
    setFileUpload(null);
    setLogoUpload(null);
    setRemoveFile(false);
    setRemoveLogo(false);
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFileUpload(null);
    setLogoUpload(null);
    setRemoveFile(false);
    setRemoveLogo(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.set('title', form.title);
      fd.set('kind', form.kind);
      fd.set('issuer', form.issuer);
      fd.set('issued_date', form.issued_date);
      fd.set('credential_id', form.credential_id);
      fd.set('credential_url', form.credential_url);
      fd.set('description', form.description);
      fd.set('skills', form.skills);

      if (fileUpload) fd.set('file', fileUpload);
      if (logoUpload) fd.set('logo', logoUpload);
      if (editingId !== null) {
        if (removeFile) fd.set('removeFile', 'true');
        if (removeLogo) fd.set('removeLogo', 'true');
      }

      if (editingId === null) {
        await apiRequest('/api/admin/certificates', { method: 'POST', body: fd });
        onFeedback('Credential created.');
      } else {
        await apiRequest(`/api/admin/certificates/${editingId}`, { method: 'PATCH', body: fd });
        onFeedback('Credential updated.');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to save credential', true);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/admin/certificates/${id}`, { method: 'DELETE' });
      if (editingId === id) resetForm();
      await onRefresh();
      onFeedback('Credential deleted.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  const handleToggleStatus = async (
    c: CertificateItem,
    patch: { published?: number; featured?: number }
  ) => {
    try {
      await apiRequest(`/api/admin/certificates/${c.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await onRefresh();
      onFeedback('Credential status updated.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Status update failed', true);
    }
  };

  const editingItem = editingId ? certificates.find((c) => c.id === editingId) : null;

  return (
    <div>
      <form onSubmit={handleSubmit} className="admin-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h2 className="project-card-title">
            {editingId ? 'Edit Credential' : 'Add Certificate or Digital Badge'}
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
            <label>Kind</label>
            <select
              className="admin-select"
              value={form.kind}
              onChange={(e) => setForm({ ...form, kind: e.target.value as 'certificate' | 'badge' })}
            >
              <option value="certificate">Certificate</option>
              <option value="badge">Digital Badge</option>
            </select>
          </div>
          <div className="admin-field">
            <label>Issuer</label>
            <input className="admin-input" value={form.issuer} onChange={(e) => setForm({ ...form, issuer: e.target.value })} required />
          </div>
          <div className="admin-field">
            <label>Issued Date</label>
            <input className="admin-input" value={form.issued_date} onChange={(e) => setForm({ ...form, issued_date: e.target.value })} placeholder="2025-02" required />
          </div>
          <div className="admin-field">
            <label>Credential ID</label>
            <input className="admin-input" value={form.credential_id} onChange={(e) => setForm({ ...form, credential_id: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Verification URL (https://...)</label>
            <input type="url" className="admin-input" value={form.credential_url} onChange={(e) => setForm({ ...form, credential_url: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Skills (comma-separated)</label>
            <input className="admin-input" value={form.skills} onChange={(e) => setForm({ ...form, skills: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Description</label>
            <textarea rows={2} className="admin-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Primary Attachment (PDF / PNG / JPG / WebP, max 4MB)</label>
            <ClipboardFileZone
              accept=".pdf,image/png,image/jpeg,image/webp"
              onFiles={(files) => {
                if (files[0]) {
                  setFileUpload(files[0]);
                  setRemoveFile(false);
                }
              }}
              onError={(msg) => onFeedback(msg, true)}
            >
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setFileUpload(e.target.files?.[0] ?? null)}
              />
              {fileUpload && (
                <span className="mono" style={{ fontSize: '0.72rem' }}>
                  Selected: {fileUpload.name}
                </span>
              )}
            </ClipboardFileZone>
            {editingItem?.file_name && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                <input type="checkbox" checked={removeFile} onChange={(e) => setRemoveFile(e.target.checked)} />
                <span>Remove existing attachment ({editingItem.file_name})</span>
              </label>
            )}
          </div>
          <div className="admin-field">
            <label>Preview Image / Issuer Logo (PNG / JPG / WebP, max 4MB)</label>
            <ClipboardFileZone
              accept="image/png,image/jpeg,image/webp"
              onFiles={(files) => {
                if (files[0]) {
                  setLogoUpload(files[0]);
                  setRemoveLogo(false);
                }
              }}
              onError={(msg) => onFeedback(msg, true)}
            >
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setLogoUpload(e.target.files?.[0] ?? null)}
              />
              {logoUpload && (
                <span className="mono" style={{ fontSize: '0.72rem' }}>
                  Selected: {logoUpload.name}
                </span>
              )}
            </ClipboardFileZone>
            {editingItem?.logo_name && (
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                <input type="checkbox" checked={removeLogo} onChange={(e) => setRemoveLogo(e.target.checked)} />
                <span>Remove existing logo ({editingItem.logo_name})</span>
              </label>
            )}
          </div>
        </div>

        <div style={{ marginTop: '14px' }}>
          <button type="submit" className="mono-pill-btn primary">
            {editingId ? 'Save Changes' : 'Create Credential'}
          </button>
        </div>
      </form>

      <div className="admin-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h2 className="project-card-title">Stored Credentials ({certificates.length})</h2>
          {certificates.length > 1 && (
            <button type="button" className="mono-pill-btn" onClick={() => setReorderOpen(true)}>
              Reorder Credentials
            </button>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {certificates.map((c) => (
            <div
              key={c.id}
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
                    {c.kind.toUpperCase()} · {c.issued_date}
                  </span>
                  <span
                    className="mono"
                    style={{
                      fontSize: '0.65rem',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      background: (c.published ?? 1) === 1 ? 'rgba(34, 197, 94, 0.14)' : 'rgba(245, 158, 11, 0.18)',
                      color: (c.published ?? 1) === 1 ? '#15803d' : '#b45309',
                    }}
                  >
                    {(c.published ?? 1) === 1 ? 'PUBLISHED' : 'DRAFT'}
                  </span>
                  {(c.featured ?? 0) === 1 && (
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
                <div style={{ fontWeight: 600, fontSize: '1.05rem' }}>{c.title}</div>
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--color-ink-muted)' }}>
                  {c.issuer} {c.file_name ? `· File: ${c.file_name}` : ''} {c.logo_name ? '· Logo attached' : ''}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="mono-pill-btn"
                  onClick={() => void handleToggleStatus(c, { published: (c.published ?? 1) === 1 ? 0 : 1 })}
                >
                  {(c.published ?? 1) === 1 ? 'Unpublish' : 'Publish'}
                </button>
                <button
                  type="button"
                  className="mono-pill-btn"
                  onClick={() => void handleToggleStatus(c, { featured: (c.featured ?? 0) === 1 ? 0 : 1 })}
                >
                  {(c.featured ?? 0) === 1 ? 'Unfeature' : 'Feature'}
                </button>
                <button type="button" className="mono-pill-btn" onClick={() => startEdit(c)}>
                  Edit
                </button>
                <button type="button" className="mono-pill-btn" onClick={() => handleDelete(c.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {reorderOpen && (
        <ReorderModal
          title="Reorder Certificates & Badges"
          items={certificates.map((c) => ({
            id: c.id,
            title: c.title,
            subtitle: `${c.kind.toUpperCase()} · ${c.issuer}`,
          }))}
          onClose={() => setReorderOpen(false)}
          onSave={async (orderedIds) => {
            await apiRequest('/api/admin/certificates/reorder', {
              method: 'PATCH',
              body: JSON.stringify({ orderedIds }),
            });
            await onRefresh();
            onFeedback('Credentials order updated.');
          }}
        />
      )}
    </div>
  );
}
