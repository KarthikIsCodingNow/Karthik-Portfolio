import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { AdminAuthGate } from '../admin/AdminAuthGate';
import { searchAdminIndex } from '../admin/adminSearchIndex';
import { CertificationsView } from '../admin/CertificationsView';
import { CustomizerView } from '../admin/CustomizerView';
import {
  BtechEducationView,
  EducationHubView,
  InterEducationView,
  SchoolEducationView,
} from '../admin/EducationViews';
import { ProjectsView } from '../admin/ProjectsView';
import { ResumeStudioView } from '../admin/ResumeStudioView';
import { AuditView, SecurityView } from '../admin/SecurityAuditViews';
import { apiRequest, setClientCsrfToken } from '../lib/api';
import { applyCustomizationTokens } from '../lib/customization';
import type { AdminOverviewResponse } from '../lib/types';

interface V2AdminPageProps {
  activeVersion?: 'v1' | 'v2' | 'v3';
  onVersionSaved?: (nextVersion: 'v1' | 'v2' | 'v3') => Promise<void>;
  onSwitchAdminUi?: (ui: 'v1' | 'v2') => void;
}

export function AdminPage({
  activeVersion = 'v1',
  onVersionSaved,
  onSwitchAdminUi,
}: V2AdminPageProps) {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [liveVersion, setLiveVersion] = useState<'v1' | 'v2' | 'v3'>(activeVersion);
  const [versionBusy, setVersionBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ msg: string; isError: boolean } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [customizerPreviewOpen, setCustomizerPreviewOpen] = useState(true);

  const location = useLocation();
  const navigate = useNavigate();
  const isCustomizerRoute = location.pathname.includes('/admin/customizer');

  useEffect(() => {
    if (isCustomizerRoute && customizerPreviewOpen) {
      setSidebarOpen(false);
    } else if (!isCustomizerRoute) {
      setSidebarOpen(true);
    }
  }, [isCustomizerRoute, customizerPreviewOpen]);

  const showFeedback = useCallback((msg: string, isError = false) => {
    setFeedback({ msg, isError });
  }, []);

  const loadOverview = useCallback(async () => {
    const data = await apiRequest<AdminOverviewResponse>('/api/admin/overview');
    const resolvedV2 = data.customizationV2 ?? data.customization;
    const normalized: AdminOverviewResponse = {
      ...data,
      customization: resolvedV2,
    };
    setOverview(normalized);
    if (data.activeVersion === 'v1' || data.activeVersion === 'v2' || data.activeVersion === 'v3') {
      setLiveVersion(data.activeVersion);
    }
    applyCustomizationTokens(resolvedV2);
  }, []);

  const handleSaveVersion = async (nextVersion: 'v1' | 'v2' | 'v3') => {
    setVersionBusy(true);
    try {
      await apiRequest<{ activeVersion: 'v1' | 'v2' | 'v3' }>('/api/admin/version', {
        method: 'PATCH',
        body: JSON.stringify({ activeVersion: nextVersion }),
      });
      setLiveVersion(nextVersion);
      if (onVersionSaved) {
        await onVersionSaved(nextVersion);
      }
      const label =
        nextVersion === 'v1'
          ? 'Classic Velvet'
          : nextVersion === 'v2'
          ? 'Studio Vault'
          : 'Skies (V3.4.1 Interactive 3D)';
      showFeedback(`Live public portfolio switched to ${nextVersion.toUpperCase()} (${label}).`);
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : 'Failed to switch version', true);
    } finally {
      setVersionBusy(false);
    }
  };

  const checkSession = useCallback(async () => {
    try {
      const csrfProbe = await apiRequest<{ authenticated: boolean }>('/api/auth/csrf');
      if (!csrfProbe.authenticated) {
        setAuthenticated(false);
        setOverview(null);
        return;
      }
      await apiRequest('/api/auth/me');
      setAuthenticated(true);
      await loadOverview();
    } catch {
      setAuthenticated(false);
      setOverview(null);
    } finally {
      setAuthChecked(true);
    }
  }, [loadOverview]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const handleLogout = async () => {
    try {
      const resp = await apiRequest<{ csrfToken?: string }>('/api/auth/logout', { method: 'POST' });
      if (resp.csrfToken) setClientCsrfToken(resp.csrfToken);
    } finally {
      setAuthenticated(false);
      setOverview(null);
    }
  };

  const searchResults = useMemo(() => {
    if (!overview) return [];
    return searchAdminIndex(searchQuery, overview.projects, overview.certificates);
  }, [searchQuery, overview]);

  const breadcrumbs = useMemo(() => {
    const segments = location.pathname.replace(/^\/admin\/?/, '').split('/').filter(Boolean);
    return ['Admin Vault', ...segments.map((s) => s.toUpperCase())];
  }, [location.pathname]);

  if (!authChecked) {
    return (
      <div className="container-swiss" style={{ paddingBlock: '80px' }}>
        <p className="mono">VERIFYING VAULT SESSION...</p>
      </div>
    );
  }

  if (!authenticated || !overview) {
    return <AdminAuthGate onAuthenticated={() => void checkSession()} />;
  }

  return (
    <div className={`admin-shell ${!sidebarOpen ? 'sidebar-collapsed' : ''}`}>
      {sidebarOpen && (
      <aside className="admin-sidebar">
        <div>
          <span className="mono" style={{ color: 'var(--color-accent)' }}>
            PRIVATE VAULT // v2.0
          </span>
          <h2 className="display-serif" style={{ margin: '4px 0 0', fontSize: '1.9rem' }}>
            Control Plane
          </h2>
        </div>

        <nav className="admin-nav-list" aria-label="Admin sections">
          <NavLink end to="/admin" className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
            <span>01. Overview</span>
          </NavLink>
          <NavLink to="/admin/education" className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
            <span>02. Education Hub</span>
          </NavLink>
          <NavLink to="/admin/certifications" className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
            <span>03. Credentials</span>
            <span>{overview.certificates.length}</span>
          </NavLink>
          <NavLink to="/admin/projects" className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
            <span>04. Projects</span>
            <span>{overview.projects.length}</span>
          </NavLink>
          <NavLink to="/admin/customizer" className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
            <span>05. Customizer</span>
          </NavLink>
          <NavLink to="/admin/resume" className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
            <span>06. Resume / TeX</span>
          </NavLink>
          <NavLink to="/admin/security" className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
            <span>07. Security &amp; 2FA</span>
          </NavLink>
          <NavLink to="/admin/audit" className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
            <span>08. Audit Chain</span>
          </NavLink>
          <NavLink to="/admin/version" className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}>
            <span>09. Version</span>
            <span>{liveVersion.toUpperCase()}</span>
          </NavLink>
        </nav>

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {onSwitchAdminUi && (
            <button
              type="button"
              className="mono-pill-btn"
              onClick={() => onSwitchAdminUi('v1')}
            >
              Open V1 Admin UI
            </button>
          )}
          <Link to="/" className="mono-pill-btn">
            View Public Site
          </Link>
          <Link to="/resume" className="mono-pill-btn">
            View Public Resume
          </Link>
          <button type="button" className="mono-pill-btn" onClick={handleLogout}>
            Sign Out
          </button>
        </div>
      </aside>
      )}

      <main className="admin-main">
        <div className="admin-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              className="mono-pill-btn"
              onClick={() => {
                setSidebarOpen((prev) => {
                  const next = !prev;
                  if (next && isCustomizerRoute) {
                    setCustomizerPreviewOpen(false);
                  }
                  return next;
                });
              }}
              title={sidebarOpen ? 'Collapse sidebar' : 'Open sidebar'}
            >
              {sidebarOpen ? <PanelLeftClose size={14} /> : <PanelLeftOpen size={14} />}
              <span>{sidebarOpen ? 'Hide Menu' : 'Menu'}</span>
            </button>
            <div className="mono" style={{ color: 'var(--color-ink-muted)', fontSize: '0.72rem' }}>
              {breadcrumbs.join(' / ')}
            </div>
          </div>

          <div className="search-command-wrap">
            <input
              type="search"
              className="admin-input"
              placeholder="Fuzzy jump: modules, customizer tokens, projects, certs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchResults.length > 0 && (
              <div className="search-results-dropdown">
                {searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    className="search-result-btn"
                    onClick={() => {
                      setSearchQuery('');
                      navigate(res.route);
                    }}
                  >
                    <span>{res.label}</span>
                    <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--color-accent)' }}>
                      {res.kind}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {feedback && (
          <div className={`banner-feedback ${feedback.isError ? 'error' : ''}`}>
            <span>{feedback.msg}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              style={{ marginLeft: '12px', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}
            >
              ×
            </button>
          </div>
        )}

        <Routes>
          <Route
            index
            element={
              <div>
                <div className="academics-grid">
                  <div className="academic-cell">
                    <span className="mono">ACTIVE PROFILE</span>
                    <h3 className="project-card-title">{overview.profile?.full_name}</h3>
                    <div className="cgpa-hero-num">
                      {overview.profile?.current_cgpa?.toFixed(2) ?? '—'}
                    </div>
                    <span className="mono">
                      CGPA · {overview.cgpaHistory.length} SEMESTERS
                    </span>
                  </div>
                  <div className="academic-cell">
                    <span className="mono">PORTFOLIO ARTIFACTS</span>
                    <h3 className="project-card-title">
                      {overview.projects.length} Projects / {overview.certificates.length} Credentials
                    </h3>
                    <p style={{ margin: 0, color: 'var(--color-ink-muted)' }}>
                      Theme: {overview.customization.themePreset} · Physics Balls:{' '}
                      {overview.customization.layout.enablePhysicsBalls ? 'ON' : 'OFF'}
                    </p>
                  </div>
                  <div className="academic-cell">
                    <span className="mono">SECURITY TELEMETRY</span>
                    <h3 className="project-card-title">
                      2FA: {overview.mfaEnabled ? 'ENABLED' : 'DISABLED'}
                    </h3>
                    <p className="mono" style={{ margin: 0 }}>
                      AUDIT CHAIN: {overview.auditChainStatus.valid ? 'VALID' : 'BROKEN'} (
                      {overview.auditChainStatus.checkedEntries} entries)
                    </p>
                  </div>
                  <div className="academic-cell">
                    <span className="mono">LIVE PORTFOLIO VERSION</span>
                    <h3 className="project-card-title">
                      {liveVersion === 'v2' ? 'V2 — Studio Vault' : 'V1 — Classic Velvet'}
                    </h3>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                      <button
                        type="button"
                        disabled={versionBusy || liveVersion === 'v1'}
                        className={`mono-pill-btn ${liveVersion === 'v1' ? 'primary' : ''}`}
                        onClick={() => void handleSaveVersion('v1')}
                      >
                        {liveVersion === 'v1' ? 'V1 Active' : 'Switch to V1'}
                      </button>
                      <button
                        type="button"
                        disabled={versionBusy || liveVersion === 'v2'}
                        className={`mono-pill-btn ${liveVersion === 'v2' ? 'primary' : ''}`}
                        onClick={() => void handleSaveVersion('v2')}
                      >
                        {liveVersion === 'v2' ? 'V2 Active' : 'Switch to V2'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            }
          />
          <Route
            path="education"
            element={<EducationHubView profile={overview.profile} cgpaHistory={overview.cgpaHistory} />}
          />
          <Route
            path="education/btech"
            element={
              <BtechEducationView
                profile={overview.profile}
                cgpaHistory={overview.cgpaHistory}
                onRefresh={loadOverview}
                onFeedback={showFeedback}
              />
            }
          />
          <Route
            path="education/inter"
            element={
              <InterEducationView
                profile={overview.profile}
                onRefresh={loadOverview}
                onFeedback={showFeedback}
              />
            }
          />
          <Route
            path="education/school"
            element={
              <SchoolEducationView
                profile={overview.profile}
                onRefresh={loadOverview}
                onFeedback={showFeedback}
              />
            }
          />
          <Route
            path="certifications"
            element={
              <CertificationsView
                certificates={overview.certificates}
                onRefresh={loadOverview}
                onFeedback={showFeedback}
              />
            }
          />
          <Route
            path="projects"
            element={
              <ProjectsView
                projects={overview.projects}
                onRefresh={loadOverview}
                onFeedback={showFeedback}
              />
            }
          />
          <Route
            path="customizer"
            element={
              <CustomizerView
                customization={overview.customization}
                overviewData={overview}
                onRefresh={loadOverview}
                onFeedback={showFeedback}
                previewOpen={customizerPreviewOpen}
                onTogglePreview={(nextOpen) => {
                  setCustomizerPreviewOpen(nextOpen);
                  if (nextOpen) setSidebarOpen(false);
                }}
              />
            }
          />
          <Route
            path="resume"
            element={<ResumeStudioView onFeedback={showFeedback} />}
          />
          <Route
            path="security"
            element={
              <SecurityView
                mfaEnabled={overview.mfaEnabled}
                onRefresh={loadOverview}
                onFeedback={showFeedback}
              />
            }
          />
          <Route
            path="audit"
            element={
              <AuditView
                auditLogs={overview.auditLogs}
                auditChainStatus={overview.auditChainStatus}
                onFeedback={showFeedback}
              />
            }
          />
          <Route
            path="islands"
            element={<Navigate to="/admin/customizer?category=game" replace />}
          />
          <Route
            path="version"
            element={
              <div className="admin-card">
                <span className="mono">SHARED NEON DATABASE // VERSION SWITCHER</span>
                <h2 className="project-card-title" style={{ margin: '6px 0 8px' }}>
                  Active Public Portfolio Version
                </h2>
                <p style={{ color: 'var(--color-ink-muted)', marginBottom: '20px' }}>
                  Both V1 and V2 share the same Neon database (profile, projects,
                  academics, credentials, resume) while storing separate visual
                  customization presets.
                </p>
                <div className="academics-grid" style={{ marginBottom: '20px' }}>
                  <div className="academic-cell">
                    <span className="mono">CLASSIC DESIGN</span>
                    <h3 className="project-card-title">V1 — Velvet Maroon</h3>
                    <p style={{ color: 'var(--color-ink-muted)', marginBottom: '14px' }}>
                      Original editorial Velvet Maroon design with Kartavatar and single-page scroll flow.
                    </p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={versionBusy || liveVersion === 'v1'}
                        className={`mono-pill-btn ${liveVersion === 'v1' ? 'primary' : ''}`}
                        onClick={() => void handleSaveVersion('v1')}
                      >
                        {liveVersion === 'v1' ? 'Active Live' : 'Activate V1'}
                      </button>
                      <a href="/?preview=v1" target="_blank" rel="noreferrer" className="mono-pill-btn">
                        Preview V1
                      </a>
                    </div>
                  </div>
                  <div className="academic-cell">
                    <span className="mono">NEW INTERACTIVE DESIGN</span>
                    <h3 className="project-card-title">V2 — Studio Vault</h3>
                    <p style={{ color: 'var(--color-ink-muted)', marginBottom: '14px' }}>
                      3D turntable cards, background physics spheres, Oni boss battle, and subpages.
                    </p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={versionBusy || liveVersion === 'v2'}
                        className={`mono-pill-btn ${liveVersion === 'v2' ? 'primary' : ''}`}
                        onClick={() => void handleSaveVersion('v2')}
                      >
                        {liveVersion === 'v2' ? 'Active Live' : 'Activate V2'}
                      </button>
                      <a href="/?preview=v2" target="_blank" rel="noreferrer" className="mono-pill-btn">
                        Preview V2
                      </a>
                    </div>
                  </div>
                  <div className="academic-cell">
                    <span className="mono">GAMIFIED 3D WORLD</span>
                    <h3 className="project-card-title">V3 — Skies (V3.4.1)</h3>
                    <p style={{ color: 'var(--color-ink-muted)', marginBottom: '14px' }}>
                      Cozy Six-Islands jetpack diorama with physics flight, Kraken rescue, wildlife, and world-space V2 banner UI.
                    </p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={versionBusy || liveVersion === 'v3'}
                        className={`mono-pill-btn ${liveVersion === 'v3' ? 'primary' : ''}`}
                        onClick={() => void handleSaveVersion('v3')}
                      >
                        {liveVersion === 'v3' ? 'Active Live' : 'Activate V3'}
                      </button>
                      <a href="/skies" target="_blank" rel="noreferrer" className="mono-pill-btn">
                        Open /skies
                      </a>
                      <a href="/?preview=v3" target="_blank" rel="noreferrer" className="mono-pill-btn">
                        Preview V3
                      </a>
                    </div>
                  </div>
                </div>
                {onSwitchAdminUi && (
                  <button
                    type="button"
                    className="mono-pill-btn"
                    onClick={() => onSwitchAdminUi('v1')}
                  >
                    Switch to V1 Admin UI (edit V1 Appearance &amp; Text)
                  </button>
                )}
              </div>
            }
          />
        </Routes>
      </main>
    </div>
  );
}
