import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import type { CgpaEntry, PortfolioProfile } from '../lib/types';
import { ReorderModal } from './ReorderModal';

interface EducationProps {
  profile: PortfolioProfile | null;
  cgpaHistory: CgpaEntry[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function EducationHubView({ profile, cgpaHistory }: Pick<EducationProps, 'profile' | 'cgpaHistory'>) {
  return (
    <div className="academics-grid">
      <div className="academic-cell">
        <span className="mono">01 // UNDERGRADUATE</span>
        <h3 className="project-card-title">{profile?.degree || 'B.Tech Degree'}</h3>
        <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>{profile?.institution}</p>
        <p className="mono">
          CGPA: {profile?.current_cgpa?.toFixed(2) ?? '—'} / {profile?.cgpa_scale ?? 10} · {cgpaHistory.length} terms
        </p>
        <Link to="/admin/education/btech" className="mono-pill-btn primary" style={{ alignSelf: 'flex-start' }}>
          Manage B.Tech &amp; CGPA
        </Link>
      </div>

      <div className="academic-cell">
        <span className="mono">02 // SENIOR SECONDARY</span>
        <h3 className="project-card-title">{profile?.inter_institution || 'Class XII / Inter'}</h3>
        <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>{profile?.inter_board}</p>
        <p className="mono">SCORE: {profile?.inter_score || '—'} · {profile?.inter_year || '—'}</p>
        <Link to="/admin/education/inter" className="mono-pill-btn primary" style={{ alignSelf: 'flex-start' }}>
          Edit Class XII
        </Link>
      </div>

      <div className="academic-cell">
        <span className="mono">03 // SECONDARY SCHOOL</span>
        <h3 className="project-card-title">{profile?.school_institution || 'Class X / School'}</h3>
        <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>{profile?.school_board}</p>
        <p className="mono">SCORE: {profile?.school_score || '—'} · {profile?.school_year || '—'}</p>
        <Link to="/admin/education/school" className="mono-pill-btn primary" style={{ alignSelf: 'flex-start' }}>
          Edit Class X
        </Link>
      </div>
    </div>
  );
}

export function BtechEducationView({ profile, cgpaHistory, onRefresh, onFeedback }: EducationProps) {
  const [form, setForm] = useState({
    full_name: profile?.full_name ?? '',
    email: profile?.email ?? '',
    phone: profile?.phone ?? '',
    location: profile?.location ?? '',
    degree: profile?.degree ?? '',
    institution: profile?.institution ?? '',
    graduation_year: profile?.graduation_year ?? '',
    current_cgpa: profile?.current_cgpa !== null && profile?.current_cgpa !== undefined ? String(profile.current_cgpa) : '',
    cgpa_scale: String(profile?.cgpa_scale ?? 10),
    current_semester: profile?.current_semester ?? '',
    availability_status: profile?.availability_status ?? '',
    objective: profile?.objective ?? '',
  });

  const [newTerm, setNewTerm] = useState({
    semester_label: '',
    sgpa: '',
    cgpa: '',
    credits: '',
    recorded_date: '',
    notes: '',
  });
  const [reorderOpen, setReorderOpen] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setForm({
      full_name: profile.full_name,
      email: profile.email,
      phone: profile.phone,
      location: profile.location,
      degree: profile.degree,
      institution: profile.institution,
      graduation_year: profile.graduation_year,
      current_cgpa: profile.current_cgpa !== null ? String(profile.current_cgpa) : '',
      cgpa_scale: String(profile.cgpa_scale),
      current_semester: profile.current_semester,
      availability_status: profile.availability_status,
      objective: profile.objective,
    });
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          ...form,
          current_cgpa: form.current_cgpa.trim() === '' ? null : Number(form.current_cgpa),
          cgpa_scale: Number(form.cgpa_scale || 10),
        }),
      });
      await onRefresh();
      onFeedback('B.Tech profile and CGPA updated.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to update profile', true);
    }
  };

  const handleAddTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/cgpa', {
        method: 'POST',
        body: JSON.stringify({
          semester_label: newTerm.semester_label,
          sgpa: Number(newTerm.sgpa),
          cgpa: Number(newTerm.cgpa),
          credits: newTerm.credits ? Number(newTerm.credits) : null,
          recorded_date: newTerm.recorded_date,
          notes: newTerm.notes,
        }),
      });
      setNewTerm({ semester_label: '', sgpa: '', cgpa: '', credits: '', recorded_date: '', notes: '' });
      await onRefresh();
      onFeedback('Semester SGPA/CGPA entry recorded.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to add semester entry', true);
    }
  };

  const handleDeleteTerm = async (id: number) => {
    try {
      await apiRequest(`/api/admin/cgpa/${id}`, { method: 'DELETE' });
      await onRefresh();
      onFeedback('Semester entry removed.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  return (
    <div>
      <form onSubmit={handleSaveProfile} className="admin-card">
        <h2 className="project-card-title" style={{ marginBottom: '14px' }}>
          B.Tech Identity &amp; Academic Standing
        </h2>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label>Full Name</label>
            <input className="admin-input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          </div>
          <div className="admin-field">
            <label>Email</label>
            <input type="email" className="admin-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div className="admin-field">
            <label>Phone</label>
            <input className="admin-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Location</label>
            <input className="admin-input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Degree</label>
            <input className="admin-input" value={form.degree} onChange={(e) => setForm({ ...form, degree: e.target.value })} required />
          </div>
          <div className="admin-field">
            <label>Institution</label>
            <input className="admin-input" value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} required />
          </div>
          <div className="admin-field">
            <label>Graduation Year</label>
            <input className="admin-input" value={form.graduation_year} onChange={(e) => setForm({ ...form, graduation_year: e.target.value })} required />
          </div>
          <div className="admin-field">
            <label>Current Semester</label>
            <input className="admin-input" value={form.current_semester} onChange={(e) => setForm({ ...form, current_semester: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Current CGPA</label>
            <input type="number" step="0.01" className="admin-input" value={form.current_cgpa} onChange={(e) => setForm({ ...form, current_cgpa: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>CGPA Scale</label>
            <input type="number" step="0.1" className="admin-input" value={form.cgpa_scale} onChange={(e) => setForm({ ...form, cgpa_scale: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Availability Status</label>
            <input className="admin-input" value={form.availability_status} onChange={(e) => setForm({ ...form, availability_status: e.target.value })} />
          </div>
          <div className="admin-field full">
            <label>Career Objective / Bio</label>
            <textarea rows={3} className="admin-textarea" value={form.objective} onChange={(e) => setForm({ ...form, objective: e.target.value })} />
          </div>
        </div>
        <div style={{ marginTop: '14px' }}>
          <button type="submit" className="mono-pill-btn primary">
            Save B.Tech Profile
          </button>
        </div>
      </form>

      <div className="admin-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <h2 className="project-card-title">Semester SGPA / CGPA Ledger</h2>
          {cgpaHistory.length > 1 && (
            <button type="button" className="mono-pill-btn" onClick={() => setReorderOpen(true)}>
              Reorder Semesters
            </button>
          )}
        </div>

        <table className="cgpa-history-table" style={{ marginBottom: '20px' }}>
          <thead>
            <tr>
              <th>Semester</th>
              <th>SGPA</th>
              <th>CGPA</th>
              <th>Credits</th>
              <th>Term</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {cgpaHistory.map((row) => (
              <tr key={row.id}>
                <td className="mono">{row.semester_label}</td>
                <td>{row.sgpa.toFixed(2)}</td>
                <td>{row.cgpa.toFixed(2)}</td>
                <td>{row.credits ?? '—'}</td>
                <td className="mono">{row.recorded_date || '—'}</td>
                <td>
                  <button type="button" className="mono-pill-btn" onClick={() => handleDeleteTerm(row.id)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <form onSubmit={handleAddTerm} className="admin-form-grid">
          <div className="admin-field">
            <label>Semester Label</label>
            <input className="admin-input" value={newTerm.semester_label} onChange={(e) => setNewTerm({ ...newTerm, semester_label: e.target.value })} placeholder="Semester VII" required />
          </div>
          <div className="admin-field">
            <label>SGPA</label>
            <input type="number" step="0.01" className="admin-input" value={newTerm.sgpa} onChange={(e) => setNewTerm({ ...newTerm, sgpa: e.target.value })} required />
          </div>
          <div className="admin-field">
            <label>Cumulative CGPA</label>
            <input type="number" step="0.01" className="admin-input" value={newTerm.cgpa} onChange={(e) => setNewTerm({ ...newTerm, cgpa: e.target.value })} required />
          </div>
          <div className="admin-field">
            <label>Credits</label>
            <input type="number" className="admin-input" value={newTerm.credits} onChange={(e) => setNewTerm({ ...newTerm, credits: e.target.value })} />
          </div>
          <div className="admin-field">
            <label>Recorded Date</label>
            <input className="admin-input" value={newTerm.recorded_date} onChange={(e) => setNewTerm({ ...newTerm, recorded_date: e.target.value })} placeholder="2025-12" />
          </div>
          <div className="admin-field">
            <label>Notes</label>
            <input className="admin-input" value={newTerm.notes} onChange={(e) => setNewTerm({ ...newTerm, notes: e.target.value })} />
          </div>
          <div className="admin-field full">
            <button type="submit" className="mono-pill-btn primary" style={{ alignSelf: 'flex-start' }}>
              Add Semester Row
            </button>
          </div>
        </form>
      </div>

      {reorderOpen && (
        <ReorderModal
          title="Reorder Semester CGPA History"
          items={cgpaHistory.map((c) => ({
            id: c.id,
            title: c.semester_label,
            subtitle: `SGPA ${c.sgpa.toFixed(2)} · CGPA ${c.cgpa.toFixed(2)}`,
          }))}
          onClose={() => setReorderOpen(false)}
          onSave={async (orderedIds) => {
            await apiRequest('/api/admin/cgpa/reorder', {
              method: 'PATCH',
              body: JSON.stringify({ orderedIds }),
            });
            await onRefresh();
            onFeedback('Semester order updated.');
          }}
        />
      )}
    </div>
  );
}

export function InterEducationView({ profile, onRefresh, onFeedback }: Pick<EducationProps, 'profile' | 'onRefresh' | 'onFeedback'>) {
  const [form, setForm] = useState({
    inter_institution: profile?.inter_institution ?? '',
    inter_board: profile?.inter_board ?? '',
    inter_stream: profile?.inter_stream ?? '',
    inter_score: profile?.inter_score ?? '',
    inter_year: profile?.inter_year ?? '',
  });

  useEffect(() => {
    if (!profile) return;
    setForm({
      inter_institution: profile.inter_institution,
      inter_board: profile.inter_board,
      inter_stream: profile.inter_stream,
      inter_score: profile.inter_score,
      inter_year: profile.inter_year,
    });
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/profile', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      await onRefresh();
      onFeedback('Class XII (Intermediate) record saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Save failed', true);
    }
  };

  return (
    <form onSubmit={handleSave} className="admin-card">
      <h2 className="project-card-title" style={{ marginBottom: '14px' }}>
        Senior Secondary (Intermediate / Class XII)
      </h2>
      <div className="admin-form-grid">
        <div className="admin-field">
          <label>Institution</label>
          <input className="admin-input" value={form.inter_institution} onChange={(e) => setForm({ ...form, inter_institution: e.target.value })} />
        </div>
        <div className="admin-field">
          <label>Board</label>
          <input className="admin-input" value={form.inter_board} onChange={(e) => setForm({ ...form, inter_board: e.target.value })} />
        </div>
        <div className="admin-field">
          <label>Stream</label>
          <input className="admin-input" value={form.inter_stream} onChange={(e) => setForm({ ...form, inter_stream: e.target.value })} />
        </div>
        <div className="admin-field">
          <label>Score / Percentage</label>
          <input className="admin-input" value={form.inter_score} onChange={(e) => setForm({ ...form, inter_score: e.target.value })} />
        </div>
        <div className="admin-field">
          <label>Completion Year</label>
          <input className="admin-input" value={form.inter_year} onChange={(e) => setForm({ ...form, inter_year: e.target.value })} />
        </div>
      </div>
      <div style={{ marginTop: '14px' }}>
        <button type="submit" className="mono-pill-btn primary">
          Save Intermediate Record
        </button>
      </div>
    </form>
  );
}

export function SchoolEducationView({ profile, onRefresh, onFeedback }: Pick<EducationProps, 'profile' | 'onRefresh' | 'onFeedback'>) {
  const [form, setForm] = useState({
    school_institution: profile?.school_institution ?? '',
    school_board: profile?.school_board ?? '',
    school_score: profile?.school_score ?? '',
    school_year: profile?.school_year ?? '',
  });

  useEffect(() => {
    if (!profile) return;
    setForm({
      school_institution: profile.school_institution,
      school_board: profile.school_board,
      school_score: profile.school_score,
      school_year: profile.school_year,
    });
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/profile', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      await onRefresh();
      onFeedback('Class X (Secondary School) record saved.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Save failed', true);
    }
  };

  return (
    <form onSubmit={handleSave} className="admin-card">
      <h2 className="project-card-title" style={{ marginBottom: '14px' }}>
        Secondary School (Class X)
      </h2>
      <div className="admin-form-grid">
        <div className="admin-field">
          <label>School Name</label>
          <input className="admin-input" value={form.school_institution} onChange={(e) => setForm({ ...form, school_institution: e.target.value })} />
        </div>
        <div className="admin-field">
          <label>Board</label>
          <input className="admin-input" value={form.school_board} onChange={(e) => setForm({ ...form, school_board: e.target.value })} />
        </div>
        <div className="admin-field">
          <label>Score / CGPA</label>
          <input className="admin-input" value={form.school_score} onChange={(e) => setForm({ ...form, school_score: e.target.value })} />
        </div>
        <div className="admin-field">
          <label>Completion Year</label>
          <input className="admin-input" value={form.school_year} onChange={(e) => setForm({ ...form, school_year: e.target.value })} />
        </div>
      </div>
      <div style={{ marginTop: '14px' }}>
        <button type="submit" className="mono-pill-btn primary">
          Save School Record
        </button>
      </div>
    </form>
  );
}
