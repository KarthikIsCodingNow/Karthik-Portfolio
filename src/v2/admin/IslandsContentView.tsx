import React, { useState } from 'react';
import { apiRequest } from '../lib/api';
import type {
  AchievementItem,
  ExperienceItem,
  IslandSectionItem,
  SkillEntryItem,
} from '../lib/types';

interface IslandsContentViewProps {
  islandSections: IslandSectionItem[];
  experiences: ExperienceItem[];
  skills: SkillEntryItem[];
  achievements: AchievementItem[];
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

export function IslandsContentView({
  islandSections,
  experiences,
  skills,
  achievements,
  onRefresh,
  onFeedback,
}: IslandsContentViewProps) {
  const [islandEdits, setIslandEdits] = useState<
    Record<
      string,
      {
        title: string;
        subtitle: string;
        plateLabel: string;
        overviewSummary: string;
        detailNotes: string;
        published: number;
      }
    >
  >({});

  const [expForm, setExpForm] = useState({
    role: '',
    organization: '',
    period: '',
    location: '',
    summary: '',
    tags: '',
  });
  const [skillForm, setSkillForm] = useState({
    name: '',
    category: 'systems' as 'languages' | 'systems' | 'ai' | 'other',
    proficiency: 'Core',
    summary: '',
  });
  const [achForm, setAchForm] = useState({
    title: '',
    issuer: '',
    achievedDate: '',
    summary: '',
    metric: '',
  });

  const getIslandDraft = (island: IslandSectionItem) =>
    islandEdits[island.island_key] ?? {
      title: island.title,
      subtitle: island.subtitle,
      plateLabel: island.plate_label,
      overviewSummary: island.overview_summary,
      detailNotes: island.detail_notes,
      published: island.published ?? 1,
    };

  const saveIsland = async (island: IslandSectionItem) => {
    const draft = getIslandDraft(island);
    try {
      await apiRequest(`/api/admin/islands/${island.island_key}`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      });
      await onRefresh();
      onFeedback(`Island ${island.island_number} (${draft.title}) saved.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Island save failed', true);
    }
  };

  const addExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/experiences', {
        method: 'POST',
        body: JSON.stringify({ ...expForm, published: 1 }),
      });
      setExpForm({ role: '', organization: '', period: '', location: '', summary: '', tags: '' });
      await onRefresh();
      onFeedback('Experience entry added.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to add experience', true);
    }
  };

  const toggleExperience = async (item: ExperienceItem, patch: { published?: number; featured?: number }) => {
    try {
      await apiRequest(`/api/admin/experiences/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          role: item.role,
          organization: item.organization,
          period: item.period,
          location: item.location,
          summary: item.summary,
          tags: item.tags,
          published: patch.published ?? item.published ?? 1,
          featured: patch.featured ?? item.featured ?? 0,
        }),
      });
      await onRefresh();
      onFeedback('Experience status updated.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  const deleteExperience = async (id: number) => {
    try {
      await apiRequest(`/api/admin/experiences/${id}`, { method: 'DELETE' });
      await onRefresh();
      onFeedback('Experience deleted.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  const addSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/skills', {
        method: 'POST',
        body: JSON.stringify({ ...skillForm, published: 1 }),
      });
      setSkillForm({ name: '', category: 'systems', proficiency: 'Core', summary: '' });
      await onRefresh();
      onFeedback('Skill entry added.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to add skill', true);
    }
  };

  const toggleSkill = async (item: SkillEntryItem, patch: { published?: number; featured?: number }) => {
    try {
      await apiRequest(`/api/admin/skills/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: item.name,
          category: item.category,
          proficiency: item.proficiency,
          summary: item.summary,
          published: patch.published ?? item.published ?? 1,
          featured: patch.featured ?? item.featured ?? 0,
        }),
      });
      await onRefresh();
      onFeedback('Skill updated.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  const deleteSkill = async (id: number) => {
    try {
      await apiRequest(`/api/admin/skills/${id}`, { method: 'DELETE' });
      await onRefresh();
      onFeedback('Skill deleted.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  const addAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/achievements', {
        method: 'POST',
        body: JSON.stringify({ ...achForm, published: 1 }),
      });
      setAchForm({ title: '', issuer: '', achievedDate: '', summary: '', metric: '' });
      await onRefresh();
      onFeedback('Achievement entry added.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Failed to add achievement', true);
    }
  };

  const toggleAchievement = async (item: AchievementItem, patch: { published?: number; featured?: number }) => {
    try {
      await apiRequest(`/api/admin/achievements/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: item.title,
          issuer: item.issuer,
          achievedDate: item.achieved_date,
          summary: item.summary,
          metric: item.metric,
          published: patch.published ?? item.published ?? 1,
          featured: patch.featured ?? item.featured ?? 0,
        }),
      });
      await onRefresh();
      onFeedback('Achievement updated.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Update failed', true);
    }
  };

  const deleteAchievement = async (id: number) => {
    try {
      await apiRequest(`/api/admin/achievements/${id}`, { method: 'DELETE' });
      await onRefresh();
      onFeedback('Achievement deleted.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Delete failed', true);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div className="admin-card">
        <span className="mono">V3.4.1 FLOATING WORLD // SIX ISLANDS CMS</span>
        <h2 className="project-card-title" style={{ margin: '6px 0 8px' }}>
          Island Section Content ({islandSections.length})
        </h2>
        <p style={{ color: 'var(--color-ink-muted)', marginBottom: '16px' }}>
          Configure pressure-plate labels, overview summaries, detail notes, and visibility for all six islands in the `/skies` interactive world.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
          {islandSections.map((island) => {
            const draft = getIslandDraft(island);
            return (
              <div
                key={island.island_key}
                style={{
                  padding: '14px',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-bg)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="mono" style={{ color: 'var(--color-accent)' }}>
                    ISLAND 0{island.island_number} · {island.island_key.toUpperCase()}
                  </span>
                  <button
                    type="button"
                    className="mono-pill-btn"
                    onClick={() =>
                      setIslandEdits((prev) => ({
                        ...prev,
                        [island.island_key]: { ...draft, published: draft.published === 1 ? 0 : 1 },
                      }))
                    }
                  >
                    {draft.published === 1 ? 'Published' : 'Draft'}
                  </button>
                </div>

                <label className="mono" style={{ fontSize: '0.7rem' }}>Title</label>
                <input
                  className="admin-input"
                  value={draft.title}
                  onChange={(e) =>
                    setIslandEdits((prev) => ({ ...prev, [island.island_key]: { ...draft, title: e.target.value } }))
                  }
                />

                <label className="mono" style={{ fontSize: '0.7rem' }}>Plate Label & Subtitle</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: '8px' }}>
                  <input
                    className="admin-input"
                    value={draft.plateLabel}
                    onChange={(e) =>
                      setIslandEdits((prev) => ({ ...prev, [island.island_key]: { ...draft, plateLabel: e.target.value } }))
                    }
                  />
                  <input
                    className="admin-input"
                    value={draft.subtitle}
                    onChange={(e) =>
                      setIslandEdits((prev) => ({ ...prev, [island.island_key]: { ...draft, subtitle: e.target.value } }))
                    }
                  />
                </div>

                <label className="mono" style={{ fontSize: '0.7rem' }}>Overview Summary</label>
                <textarea
                  className="admin-input"
                  rows={2}
                  value={draft.overviewSummary}
                  onChange={(e) =>
                    setIslandEdits((prev) => ({
                      ...prev,
                      [island.island_key]: { ...draft, overviewSummary: e.target.value },
                    }))
                  }
                />

                <label className="mono" style={{ fontSize: '0.7rem' }}>Detail Notes</label>
                <textarea
                  className="admin-input"
                  rows={2}
                  value={draft.detailNotes}
                  onChange={(e) =>
                    setIslandEdits((prev) => ({
                      ...prev,
                      [island.island_key]: { ...draft, detailNotes: e.target.value },
                    }))
                  }
                />

                <button type="button" className="mono-pill-btn primary" onClick={() => void saveIsland(island)}>
                  Save Island 0{island.island_number}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="admin-card">
        <span className="mono">CAREER // EXPERIENCES ({experiences.length})</span>
        <h2 className="project-card-title" style={{ margin: '6px 0 12px' }}>Experience Entries</h2>
        <form onSubmit={addExperience} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '10px', marginBottom: '16px' }}>
          <input className="admin-input" placeholder="Role" value={expForm.role} onChange={(e) => setExpForm((s) => ({ ...s, role: e.target.value }))} required />
          <input className="admin-input" placeholder="Organization" value={expForm.organization} onChange={(e) => setExpForm((s) => ({ ...s, organization: e.target.value }))} required />
          <input className="admin-input" placeholder="Period" value={expForm.period} onChange={(e) => setExpForm((s) => ({ ...s, period: e.target.value }))} required />
          <input className="admin-input" placeholder="Location" value={expForm.location} onChange={(e) => setExpForm((s) => ({ ...s, location: e.target.value }))} />
          <input className="admin-input" placeholder="Tags (comma separated)" value={expForm.tags} onChange={(e) => setExpForm((s) => ({ ...s, tags: e.target.value }))} />
          <input className="admin-input" placeholder="Summary" value={expForm.summary} onChange={(e) => setExpForm((s) => ({ ...s, summary: e.target.value }))} required />
          <button type="submit" className="mono-pill-btn primary">Add Experience</button>
        </form>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {experiences.map((exp) => (
            <div key={exp.id} style={{ padding: '12px', border: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
              <div>
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--color-accent)' }}>
                  {exp.organization} · {exp.period} · {(exp.published ?? 1) === 1 ? 'PUBLISHED' : 'DRAFT'}
                </div>
                <div style={{ fontWeight: 600 }}>{exp.role}</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--color-ink-muted)' }}>{exp.summary}</div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="mono-pill-btn" onClick={() => void toggleExperience(exp, { published: (exp.published ?? 1) === 1 ? 0 : 1 })}>
                  {(exp.published ?? 1) === 1 ? 'Unpublish' : 'Publish'}
                </button>
                <button type="button" className="mono-pill-btn" onClick={() => void deleteExperience(exp.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="admin-card">
        <span className="mono">TECH STACK // SKILLS ({skills.length})</span>
        <h2 className="project-card-title" style={{ margin: '6px 0 12px' }}>Skills Entries</h2>
        <form onSubmit={addSkill} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '10px', marginBottom: '16px' }}>
          <input className="admin-input" placeholder="Skill name" value={skillForm.name} onChange={(e) => setSkillForm((s) => ({ ...s, name: e.target.value }))} required />
          <select className="admin-input" value={skillForm.category} onChange={(e) => setSkillForm((s) => ({ ...s, category: e.target.value as 'languages' | 'systems' | 'ai' | 'other' }))}>
            <option value="languages">Languages</option>
            <option value="systems">Systems & Web</option>
            <option value="ai">AI & Data</option>
            <option value="other">Other</option>
          </select>
          <input className="admin-input" placeholder="Proficiency" value={skillForm.proficiency} onChange={(e) => setSkillForm((s) => ({ ...s, proficiency: e.target.value }))} />
          <input className="admin-input" placeholder="Note / summary" value={skillForm.summary} onChange={(e) => setSkillForm((s) => ({ ...s, summary: e.target.value }))} />
          <button type="submit" className="mono-pill-btn primary">Add Skill</button>
        </form>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {skills.map((skill) => (
            <div key={skill.id} style={{ padding: '6px 10px', border: '1px solid var(--color-border)', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span className="mono" style={{ fontSize: '0.72rem' }}>
                [{skill.category}] {skill.name} {(skill.published ?? 1) === 0 ? '(DRAFT)' : ''}
              </span>
              <button type="button" className="mono-pill-btn" onClick={() => void toggleSkill(skill, { published: (skill.published ?? 1) === 1 ? 0 : 1 })}>
                {(skill.published ?? 1) === 1 ? 'Hide' : 'Show'}
              </button>
              <button type="button" className="mono-pill-btn" onClick={() => void deleteSkill(skill.id)}>
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="admin-card">
        <span className="mono">RECOGNITION // ACHIEVEMENTS ({achievements.length})</span>
        <h2 className="project-card-title" style={{ margin: '6px 0 12px' }}>Achievements Ledger</h2>
        <form onSubmit={addAchievement} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', marginBottom: '16px' }}>
          <input className="admin-input" placeholder="Title" value={achForm.title} onChange={(e) => setAchForm((s) => ({ ...s, title: e.target.value }))} required />
          <input className="admin-input" placeholder="Issuer" value={achForm.issuer} onChange={(e) => setAchForm((s) => ({ ...s, issuer: e.target.value }))} />
          <input className="admin-input" placeholder="Date / Metric" value={achForm.achievedDate} onChange={(e) => setAchForm((s) => ({ ...s, achievedDate: e.target.value }))} />
          <input className="admin-input" placeholder="Summary" value={achForm.summary} onChange={(e) => setAchForm((s) => ({ ...s, summary: e.target.value }))} required />
          <button type="submit" className="mono-pill-btn primary">Add Achievement</button>
        </form>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {achievements.map((ach) => (
            <div key={ach.id} style={{ padding: '12px', border: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
              <div>
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--color-accent)' }}>
                  {ach.issuer || 'Verified'} {(ach.published ?? 1) === 1 ? '· PUBLISHED' : '· DRAFT'}
                </div>
                <div style={{ fontWeight: 600 }}>{ach.title}</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--color-ink-muted)' }}>{ach.summary}</div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="mono-pill-btn" onClick={() => void toggleAchievement(ach, { published: (ach.published ?? 1) === 1 ? 0 : 1 })}>
                  {(ach.published ?? 1) === 1 ? 'Unpublish' : 'Publish'}
                </button>
                <button type="button" className="mono-pill-btn" onClick={() => void deleteAchievement(ach.id)}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
