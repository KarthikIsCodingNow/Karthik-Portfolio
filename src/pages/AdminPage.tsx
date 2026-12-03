import React, { useCallback, useEffect, useState } from 'react';
import {
  AuditLogItem,
  CertificateItem,
  CgpaEntry,
  PortfolioProfile,
  ProjectItem,
  SiteCustomization,
} from '../types/portfolio';
import { DEFAULT_CUSTOMIZATION } from '../utils/customizerCatalog';
import { FrontendCustomizerStudio } from '../components/FrontendCustomizerStudio';

interface AdminPageProps {
  onNavigate: (path: string) => void;
  onPortfolioUpdated: () => Promise<void>;
  onPreviewCustomization: (next: SiteCustomization) => void;
}

interface AdminOverview {
  profile: PortfolioProfile;
  cgpaHistory: CgpaEntry[];
  certificates: CertificateItem[];
  projects: ProjectItem[];
  auditLogs: AuditLogItem[];
  customization?: SiteCustomization;
  auditChainStatus?: { valid: boolean; checkedEntries: number };
  mfaEnabled?: boolean;
}

export const AdminPage: React.FC<AdminPageProps> = ({
  onNavigate,
  onPortfolioUpdated,
  onPreviewCustomization,
}) => {
  const [csrfToken, setCsrfToken] = useState<string>('');
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [overview, setOverview] = useState<AdminOverview | null>(null);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [authMode, setAuthMode] = useState<'login' | 'reset'>('login');
  const [loginEmail, setLoginEmail] = useState('karthikeyaganugula07@gmail.com');
  const [loginPassword, setLoginPassword] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState(false);
  const [loginTotp, setLoginTotp] = useState('');
  const [resetEmail, setResetEmail] = useState('karthikeyaganugula07@gmail.com');
  const [resetToken, setResetToken] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');

  const [mfaSetupSecret, setMfaSetupSecret] = useState('');
  const [mfaSetupUri, setMfaSetupUri] = useState('');
  const [mfaVerifyCode, setMfaVerifyCode] = useState('');
  const [mfaDisablePass, setMfaDisablePass] = useState('');
  const [mfaDisableCode, setMfaDisableCode] = useState('');

  const [currentCgpa, setCurrentCgpa] = useState('');
  const [cgpaScale, setCgpaScale] = useState('10');
  const [currentSemester, setCurrentSemester] = useState('');
  const [availabilityStatus, setAvailabilityStatus] = useState('');
  const [objective, setObjective] = useState('');

  const [semLabel, setSemLabel] = useState('');
  const [semSgpa, setSemSgpa] = useState('');
  const [semCgpa, setSemCgpa] = useState('');
  const [semCredits, setSemCredits] = useState('');
  const [semDate, setSemDate] = useState('Nov 2026');
  const [semNotes, setSemNotes] = useState('');

  const [certTitle, setCertTitle] = useState('');
  const [certKind, setCertKind] = useState<'certificate' | 'badge'>('certificate');
  const [certIssuer, setCertIssuer] = useState('');
  const [certDate, setCertDate] = useState('Nov 2026');
  const [certCredId, setCertCredId] = useState('');
  const [certCredUrl, setCertCredUrl] = useState('');
  const [certSkills, setCertSkills] = useState('');
  const [certDesc, setCertDesc] = useState('');
  const [certFile, setCertFile] = useState<File | null>(null);

  const [projTitle, setProjTitle] = useState('');
  const [projPeriod, setProjPeriod] = useState('Nov 2026');
  const [projCategory, setProjCategory] = useState('Engineering');
  const [projMetric, setProjMetric] = useState('');
  const [projStack, setProjStack] = useState('');
  const [projRepoUrl, setProjRepoUrl] = useState('');
  const [projSummary, setProjSummary] = useState('');

  const [currPass, setCurrPass] = useState('');
  const [nextPass, setNextPass] = useState('');

  const [customDraft, setCustomDraft] = useState<SiteCustomization>(
    DEFAULT_CUSTOMIZATION
  );
  const [savingCustom, setSavingCustom] = useState(false);

  const refreshCsrf = useCallback(async (): Promise<{
    csrfToken: string;
    authenticated: boolean;
    email?: string;
  }> => {
    const res = await fetch('/api/auth/csrf', { credentials: 'include' });
    const body = (await res.json()) as {
      csrfToken: string;
      authenticated: boolean;
      email?: string;
    };
    setCsrfToken(body.csrfToken);
    return body;
  }, []);

  const loadOverview = useCallback(async () => {
    const res = await fetch('/api/admin/overview', {
      credentials: 'include',
    });
    if (!res.ok) {
      throw new Error('Unable to load admin overview.');
    }
    const data = (await res.json()) as AdminOverview;
    setOverview(data);
    setCurrentCgpa(
      data.profile.current_cgpa !== null && data.profile.current_cgpa !== undefined
        ? String(data.profile.current_cgpa)
        : ''
    );
    setCgpaScale(String(data.profile.cgpa_scale));
    setCurrentSemester(data.profile.current_semester);
    setAvailabilityStatus(data.profile.availability_status);
    setObjective(data.profile.objective);
    if (data.customization) {
      const merged = { ...DEFAULT_CUSTOMIZATION, ...data.customization };
      setCustomDraft(merged);
      onPreviewCustomization(merged);
    }
  }, [onPreviewCustomization]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const sessionState = await refreshCsrf();
        if (sessionState.authenticated && active) {
          setAuthenticated(true);
          setAdminEmail(sessionState.email || '');
          await loadOverview();
        }
      } catch {
        // Stay on login gate
      } finally {
        if (active) setCheckingAuth(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [refreshCsrf, loadOverview]);

  const clearFeedback = () => {
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': token,
        },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          ...(mfaChallenge && loginTotp ? { totpCode: loginTotp } : {}),
        }),
      });
      const data = (await res.json()) as {
        authenticated?: boolean;
        mfaRequired?: boolean;
        csrfToken?: string;
        user?: { email: string };
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Authentication failed.');
        return;
      }
      if (data.mfaRequired) {
        setMfaChallenge(true);
        setStatusMsg('ENTER YOUR 6-DIGIT AUTHENTICATOR (TOTP) CODE.');
        return;
      }
      if (data.csrfToken) setCsrfToken(data.csrfToken);
      setAuthenticated(true);
      setMfaChallenge(false);
      setLoginTotp('');
      setAdminEmail(data.user?.email || loginEmail);
      setLoginPassword('');
      await loadOverview();
      setStatusMsg('AUTHENTICATED. ADMIN VAULT UNLOCKED.');
    } catch {
      setErrorMsg('NETWORK ERROR DURING SIGN-IN.');
    }
  };

  const handleResetRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const token = csrfToken || (await refreshCsrf()).csrfToken;
    const res = await fetch('/api/auth/reset-request', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': token,
      },
      body: JSON.stringify({ email: resetEmail }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Unable to request reset.');
      return;
    }
    setStatusMsg(
      data.message || 'Reset instruction processed if account exists.'
    );
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const token = csrfToken || (await refreshCsrf()).csrfToken;
    const res = await fetch('/api/auth/reset-confirm', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': token,
      },
      body: JSON.stringify({
        token: resetToken,
        newPassword: resetNewPassword,
      }),
    });
    const data = (await res.json()) as { reset?: boolean; error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Password reset failed.');
      return;
    }
    setResetToken('');
    setResetNewPassword('');
    setAuthMode('login');
    setStatusMsg('PASSWORD UPDATED. SIGN IN WITH YOUR NEW PASSWORD.');
  };

  const handleLogout = async () => {
    clearFeedback();
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-CSRF-Token': csrfToken },
    });
    setAuthenticated(false);
    setOverview(null);
    await refreshCsrf();
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const res = await fetch('/api/admin/profile', {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        currentCgpa: Number(currentCgpa),
        cgpaScale: Number(cgpaScale),
        currentSemester,
        availabilityStatus,
        objective,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to update profile.');
      return;
    }
    await loadOverview();
    await onPortfolioUpdated();
    setStatusMsg('ACADEMIC PROFILE & CGPA SYNCED TO PUBLIC PORTFOLIO.');
  };

  const handleAddCgpa = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const res = await fetch('/api/admin/cgpa', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        semesterLabel: semLabel,
        sgpa: Number(semSgpa),
        cgpa: Number(semCgpa),
        credits: semCredits ? Number(semCredits) : undefined,
        recordedDate: semDate,
        notes: semNotes,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to record semester CGPA.');
      return;
    }
    setSemLabel('');
    setSemSgpa('');
    setSemCgpa('');
    setSemCredits('');
    setSemNotes('');
    await loadOverview();
    await onPortfolioUpdated();
    setStatusMsg('SEMESTER CGPA RECORDED.');
  };

  const handleDeleteCgpa = async (id: number) => {
    clearFeedback();
    const res = await fetch(`/api/admin/cgpa/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'X-CSRF-Token': csrfToken },
    });
    if (!res.ok) {
      setErrorMsg('Unable to delete CGPA entry.');
      return;
    }
    await loadOverview();
    await onPortfolioUpdated();
    setStatusMsg('CGPA ENTRY REMOVED.');
  };

  const handleAddCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const formData = new FormData();
    formData.append('title', certTitle);
    formData.append('kind', certKind);
    formData.append('issuer', certIssuer);
    formData.append('issuedDate', certDate);
    formData.append('credentialId', certCredId);
    formData.append('credentialUrl', certCredUrl);
    formData.append('skills', certSkills);
    formData.append('description', certDesc);
    if (certFile) {
      formData.append('file', certFile);
    }

    const res = await fetch('/api/admin/certificates', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-CSRF-Token': csrfToken },
      body: formData,
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Failed to publish certificate.');
      return;
    }
    setCertTitle('');
    setCertIssuer('');
    setCertCredId('');
    setCertCredUrl('');
    setCertSkills('');
    setCertDesc('');
    setCertFile(null);
    await loadOverview();
    await onPortfolioUpdated();
    setStatusMsg('CERTIFICATE / BADGE PUBLISHED.');
  };

  const handleDeleteCertificate = async (id: number) => {
    clearFeedback();
    const res = await fetch(`/api/admin/certificates/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'X-CSRF-Token': csrfToken },
    });
    if (!res.ok) {
      setErrorMsg('Unable to delete certificate.');
      return;
    }
    await loadOverview();
    await onPortfolioUpdated();
    setStatusMsg('CERTIFICATE REMOVED.');
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const res = await fetch('/api/admin/projects', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        title: projTitle,
        period: projPeriod,
        category: projCategory,
        metric: projMetric,
        stack: projStack,
        repoUrl: projRepoUrl,
        summary: projSummary,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Unable to add project.');
      return;
    }
    setProjTitle('');
    setProjMetric('');
    setProjStack('');
    setProjRepoUrl('');
    setProjSummary('');
    await loadOverview();
    await onPortfolioUpdated();
    setStatusMsg('PROJECT ADDED TO PUBLIC PORTFOLIO.');
  };

  const handleDeleteProject = async (id: number) => {
    clearFeedback();
    const res = await fetch(`/api/admin/projects/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'X-CSRF-Token': csrfToken },
    });
    if (!res.ok) {
      setErrorMsg('Unable to delete project.');
      return;
    }
    await loadOverview();
    await onPortfolioUpdated();
    setStatusMsg('PROJECT REMOVED.');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        currentPassword: currPass,
        newPassword: nextPass,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Password change failed.');
      return;
    }
    setCurrPass('');
    setNextPass('');
    setStatusMsg('ADMIN PASSWORD ROTATED. OTHER SESSIONS REVOKED.');
  };

  const handleDraftCustomizationChange = (next: SiteCustomization) => {
    setCustomDraft(next);
    onPreviewCustomization(next);
  };

  const handleSaveCustomization = async () => {
    clearFeedback();
    setSavingCustom(true);
    try {
      const res = await fetch('/api/admin/customization', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
        },
        body: JSON.stringify(customDraft),
      });
      const data = (await res.json()) as {
        error?: string;
        customization?: SiteCustomization;
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to save frontend customization.');
        return;
      }
      if (data.customization) {
        setCustomDraft(data.customization);
        onPreviewCustomization(data.customization);
      }
      await loadOverview();
      await onPortfolioUpdated();
      setStatusMsg('FRONTEND AESTHETICS & COPY SAVED TO LIVE PORTFOLIO.');
    } finally {
      setSavingCustom(false);
    }
  };

  const handleRefreshSession = async () => {
    clearFeedback();
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-CSRF-Token': csrfToken },
    });
    const data = (await res.json()) as { csrfToken?: string; error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Unable to refresh session.');
      return;
    }
    if (data.csrfToken) setCsrfToken(data.csrfToken);
    await loadOverview();
    setStatusMsg('SESSION TOKEN & CSRF ROTATED.');
  };

  const handleMfaSetup = async () => {
    clearFeedback();
    const res = await fetch('/api/auth/mfa/setup', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-CSRF-Token': csrfToken },
    });
    const data = (await res.json()) as {
      secret?: string;
      otpauthUri?: string;
      error?: string;
    };
    if (!res.ok || !data.secret) {
      setErrorMsg(data.error || 'Unable to initialize MFA setup.');
      return;
    }
    setMfaSetupSecret(data.secret);
    setMfaSetupUri(data.otpauthUri || '');
    setStatusMsg('ADD THE SECRET TO YOUR AUTHENTICATOR APP AND VERIFY BELOW.');
  };

  const handleMfaEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const res = await fetch('/api/auth/mfa/enable', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ code: mfaVerifyCode }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Unable to enable MFA.');
      return;
    }
    setMfaSetupSecret('');
    setMfaSetupUri('');
    setMfaVerifyCode('');
    await loadOverview();
    setStatusMsg('TOTP TWO-FACTOR AUTHENTICATION ENABLED.');
  };

  const handleMfaDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const res = await fetch('/api/auth/mfa/disable', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        currentPassword: mfaDisablePass,
        code: mfaDisableCode,
      }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Unable to disable MFA.');
      return;
    }
    setMfaDisablePass('');
    setMfaDisableCode('');
    await loadOverview();
    setStatusMsg('TOTP MFA DISABLED.');
  };

  const handleResetCustomization = async () => {
    clearFeedback();
    setSavingCustom(true);
    try {
      const res = await fetch('/api/admin/customization/reset', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': csrfToken },
      });
      const data = (await res.json()) as {
        error?: string;
        customization?: SiteCustomization;
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to reset customization.');
        return;
      }
      const next = data.customization || DEFAULT_CUSTOMIZATION;
      setCustomDraft(next);
      onPreviewCustomization(next);
      await loadOverview();
      await onPortfolioUpdated();
      setStatusMsg('FRONTEND AESTHETICS RESET TO VELVET MAROON DEFAULTS.');
    } finally {
      setSavingCustom(false);
    }
  };

  if (checkingAuth) {
    return (
      <main className="vm-admin-shell">
        <div className="vm-container">
          <p className="font-mono-meta">VERIFYING ADMIN SESSION…</p>
        </div>
      </main>
    );
  }

  if (!authenticated) {
    return (
      <main className="vm-admin-shell">
        <div className="vm-container" style={{ maxWidth: '680px' }}>
          <span className="vm-section-kicker">PROTECTED ROUTE // /ADMIN</span>
          <h1 className="vm-section-title" style={{ marginBottom: '18px' }}>
            ADMIN VAULT
          </h1>
          <p style={{ marginBottom: '28px', opacity: 0.85 }}>
            Sign in with administrator credentials to record new CGPAs, upload
            certificate PDFs or badge images, and manage projects. Protected by
            HttpOnly cookies, CSRF tokens, rate limiting, and account lockout.
          </p>

          {statusMsg && <div className="vm-banner">{statusMsg}</div>}
          {errorMsg && (
            <div className="vm-banner vm-banner-inverted">ERROR // {errorMsg}</div>
          )}

          <div style={{ display: 'flex', gap: '12px', marginBottom: '24px' }}>
            <button
              type="button"
              className={
                authMode === 'login'
                  ? 'vm-btn-pill-light'
                  : 'vm-btn-pill-light vm-btn-pill-outline-light'
              }
              onClick={() => setAuthMode('login')}
            >
              SIGN IN
            </button>
            <button
              type="button"
              className={
                authMode === 'reset'
                  ? 'vm-btn-pill-light'
                  : 'vm-btn-pill-light vm-btn-pill-outline-light'
              }
              onClick={() => setAuthMode('reset')}
            >
              RESET PASSWORD
            </button>
          </div>

          {authMode === 'login' ? (
            <form className="vm-admin-box-alabaster" onSubmit={handleLogin}>
              <div className="vm-field-group">
                <label htmlFor="login-email" className="vm-field-label">
                  ADMIN EMAIL
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  className="vm-input-light"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                />
              </div>

              <div className="vm-field-group">
                <label htmlFor="login-password" className="vm-field-label">
                  PASSWORD
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  className="vm-input-light"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
              </div>

              {mfaChallenge && (
                <div className="vm-field-group">
                  <label htmlFor="login-totp" className="vm-field-label">
                    6-DIGIT AUTHENTICATOR (TOTP) CODE
                  </label>
                  <input
                    id="login-totp"
                    type="text"
                    inputMode="numeric"
                    pattern="^\d{6}$"
                    maxLength={6}
                    required
                    className="vm-input-light"
                    value={loginTotp}
                    onChange={(e) => setLoginTotp(e.target.value)}
                  />
                </div>
              )}

              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '20px' }}>
                <button type="submit" className="vm-btn-pill-dark">
                  UNLOCK VAULT
                </button>
                <button
                  type="button"
                  className="vm-btn-pill-dark vm-btn-pill-outline-dark"
                  onClick={() => onNavigate('/')}
                >
                  RETURN TO PORTFOLIO
                </button>
              </div>
            </form>
          ) : (
            <div className="vm-admin-box-alabaster">
              <form
                onSubmit={handleResetRequest}
                style={{
                  paddingBottom: '22px',
                  marginBottom: '22px',
                  borderBottom: '2px solid var(--maroon)',
                }}
              >
                <span className="vm-section-kicker">
                  STEP 1 // REQUEST SINGLE-USE TOKEN
                </span>
                <div className="vm-field-group">
                  <label htmlFor="reset-email" className="vm-field-label">
                    REGISTERED ADMIN EMAIL
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    className="vm-input-light"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                  />
                </div>
                <button type="submit" className="vm-btn-pill-dark">
                  GENERATE RESET TOKEN
                </button>
              </form>

              <form onSubmit={handleResetConfirm}>
                <span className="vm-section-kicker">
                  STEP 2 // CONFIRM NEW PASSWORD
                </span>
                <div className="vm-field-group">
                  <label htmlFor="reset-token" className="vm-field-label">
                    RESET TOKEN
                  </label>
                  <input
                    id="reset-token"
                    type="text"
                    required
                    className="vm-input-light"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                  />
                </div>
                <div className="vm-field-group">
                  <label htmlFor="reset-new-pass" className="vm-field-label">
                    NEW PASSWORD (12+ CHARS, UPPER, LOWER, DIGIT, SYMBOL)
                  </label>
                  <input
                    id="reset-new-pass"
                    type="password"
                    required
                    minLength={12}
                    className="vm-input-light"
                    value={resetNewPassword}
                    onChange={(e) => setResetNewPassword(e.target.value)}
                  />
                </div>
                <button type="submit" className="vm-btn-pill-dark">
                  CONFIRM PASSWORD RESET
                </button>
              </form>
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="vm-admin-shell">
      <div className="vm-container">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: '20px',
            marginBottom: '32px',
            paddingBottom: '22px',
            borderBottom: '2px solid var(--alabaster)',
          }}
        >
          <div>
            <span className="vm-section-kicker">
              AUTHENTICATED ADMINISTRATOR // {adminEmail}
            </span>
            <h1 className="vm-section-title">ADMIN VAULT</h1>
          </div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="vm-btn-pill-light vm-btn-pill-outline-light"
              onClick={() => onNavigate('/')}
            >
              VIEW PUBLIC PORTFOLIO
            </button>
            <button
              type="button"
              className="vm-btn-pill-light"
              onClick={handleLogout}
            >
              SIGN OUT
            </button>
          </div>
        </div>

        {statusMsg && <div className="vm-banner">{statusMsg}</div>}
        {errorMsg && (
          <div className="vm-banner vm-banner-inverted">ERROR // {errorMsg}</div>
        )}

        {/* ROW 0: FRONTEND CUSTOMIZER STUDIO */}
        <FrontendCustomizerStudio
          draft={customDraft}
          onChangeDraft={handleDraftCustomizationChange}
          onSave={handleSaveCustomization}
          onResetAll={handleResetCustomization}
          saving={savingCustom}
        />

        {/* ROW 1: CGPA & ACADEMIC PROFILE */}
        <div className="vm-admin-grid" style={{ marginBottom: '36px' }}>
          <form className="vm-admin-box-alabaster" onSubmit={handleProfileSave}>
            <span className="vm-section-kicker">
              01 // ACADEMIC PROFILE &amp; CURRENT CGPA
            </span>
            <div className="vm-field-group">
              <label htmlFor="prof-cgpa" className="vm-field-label">
                CURRENT CUMULATIVE CGPA
              </label>
              <input
                id="prof-cgpa"
                type="number"
                step="0.01"
                min="0"
                max="10"
                required
                className="vm-input-light"
                value={currentCgpa}
                onChange={(e) => setCurrentCgpa(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="prof-scale" className="vm-field-label">
                CGPA SCALE
              </label>
              <input
                id="prof-scale"
                type="number"
                step="1"
                min="4"
                max="10"
                required
                className="vm-input-light"
                value={cgpaScale}
                onChange={(e) => setCgpaScale(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="prof-sem" className="vm-field-label">
                CURRENT SEMESTER / STANDING
              </label>
              <input
                id="prof-sem"
                type="text"
                required
                className="vm-input-light"
                value={currentSemester}
                onChange={(e) => setCurrentSemester(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="prof-avail" className="vm-field-label">
                AVAILABILITY HEADLINE
              </label>
              <input
                id="prof-avail"
                type="text"
                required
                className="vm-input-light"
                value={availabilityStatus}
                onChange={(e) => setAvailabilityStatus(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="prof-obj" className="vm-field-label">
                CAREER OBJECTIVE
              </label>
              <textarea
                id="prof-obj"
                rows={3}
                required
                className="vm-input-light"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
              />
            </div>
            <button type="submit" className="vm-btn-pill-dark">
              UPDATE PROFILE &amp; CGPA
            </button>
          </form>

          <div className="vm-admin-box-maroon">
            <form
              onSubmit={handleAddCgpa}
              style={{
                paddingBottom: '24px',
                marginBottom: '24px',
                borderBottom: '2px solid var(--alabaster)',
              }}
            >
              <span className="vm-section-kicker">
                02 // APPEND SEMESTER SGPA &amp; CGPA
              </span>
              <div className="vm-field-group">
                <label htmlFor="sem-label" className="vm-field-label">
                  SEMESTER LABEL (E.G. SEMESTER IV)
                </label>
                <input
                  id="sem-label"
                  type="text"
                  required
                  className="vm-input-dark"
                  value={semLabel}
                  onChange={(e) => setSemLabel(e.target.value)}
                />
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr 1fr',
                  gap: '12px',
                }}
              >
                <div className="vm-field-group">
                  <label htmlFor="sem-sgpa" className="vm-field-label">
                    SGPA
                  </label>
                  <input
                    id="sem-sgpa"
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    required
                    className="vm-input-dark"
                    value={semSgpa}
                    onChange={(e) => setSemSgpa(e.target.value)}
                  />
                </div>
                <div className="vm-field-group">
                  <label htmlFor="sem-cgpa" className="vm-field-label">
                    CGPA
                  </label>
                  <input
                    id="sem-cgpa"
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    required
                    className="vm-input-dark"
                    value={semCgpa}
                    onChange={(e) => setSemCgpa(e.target.value)}
                  />
                </div>
                <div className="vm-field-group">
                  <label htmlFor="sem-credits" className="vm-field-label">
                    CREDITS
                  </label>
                  <input
                    id="sem-credits"
                    type="number"
                    min="1"
                    max="60"
                    className="vm-input-dark"
                    value={semCredits}
                    onChange={(e) => setSemCredits(e.target.value)}
                  />
                </div>
              </div>
              <div className="vm-field-group">
                <label htmlFor="sem-date" className="vm-field-label">
                  RECORDED DATE
                </label>
                <input
                  id="sem-date"
                  type="text"
                  required
                  className="vm-input-dark"
                  value={semDate}
                  onChange={(e) => setSemDate(e.target.value)}
                />
              </div>
              <div className="vm-field-group">
                <label htmlFor="sem-notes" className="vm-field-label">
                  NOTES (OPTIONAL)
                </label>
                <input
                  id="sem-notes"
                  type="text"
                  className="vm-input-dark"
                  value={semNotes}
                  onChange={(e) => setSemNotes(e.target.value)}
                />
              </div>
              <button type="submit" className="vm-btn-pill-light">
                RECORD SEMESTER CGPA
              </button>
            </form>

            <span className="vm-section-kicker">RECORDED SEMESTER LEDGER</span>
            {overview?.cgpaHistory.length === 0 ? (
              <p className="font-mono-meta" style={{ opacity: 0.75 }}>
                NO SEMESTER ENTRIES RECORDED YET.
              </p>
            ) : (
              <div>
                {overview?.cgpaHistory.map((item) => (
                  <div key={item.id} className="vm-admin-row-light">
                    <div>
                      <div className="font-mono-meta" style={{ fontSize: '11px', opacity: 0.75 }}>
                        {item.recorded_date}
                      </div>
                      <strong>{item.semester_label}</strong> — SGPA{' '}
                      {item.sgpa.toFixed(2)} · CGPA {item.cgpa.toFixed(2)}
                    </div>
                    <button
                      type="button"
                      className="vm-btn-pill-light vm-btn-pill-outline-light"
                      onClick={() => handleDeleteCgpa(item.id)}
                    >
                      DELETE
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ROW 2: CERTIFICATES & BADGES */}
        <div className="vm-admin-grid" style={{ marginBottom: '36px' }}>
          <form className="vm-admin-box-alabaster" onSubmit={handleAddCertificate}>
            <span className="vm-section-kicker">
              03 // ADD CERTIFICATE OR BADGE + PDF / IMAGE
            </span>
            <div className="vm-field-group">
              <label htmlFor="cert-kind" className="vm-field-label">
                ARTIFACT TYPE
              </label>
              <select
                id="cert-kind"
                className="vm-input-light"
                value={certKind}
                onChange={(e) =>
                  setCertKind(e.target.value as 'certificate' | 'badge')
                }
              >
                <option value="certificate">CERTIFICATE</option>
                <option value="badge">DIGITAL BADGE</option>
              </select>
            </div>
            <div className="vm-field-group">
              <label htmlFor="cert-title" className="vm-field-label">
                TITLE
              </label>
              <input
                id="cert-title"
                type="text"
                required
                className="vm-input-light"
                value={certTitle}
                onChange={(e) => setCertTitle(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="cert-issuer" className="vm-field-label">
                ISSUER (E.G. IBM, COURSERA, AWS)
              </label>
              <input
                id="cert-issuer"
                type="text"
                required
                className="vm-input-light"
                value={certIssuer}
                onChange={(e) => setCertIssuer(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="cert-date" className="vm-field-label">
                ISSUED DATE
              </label>
              <input
                id="cert-date"
                type="text"
                required
                className="vm-input-light"
                value={certDate}
                onChange={(e) => setCertDate(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="cert-cred-id" className="vm-field-label">
                CREDENTIAL ID
              </label>
              <input
                id="cert-cred-id"
                type="text"
                className="vm-input-light"
                value={certCredId}
                onChange={(e) => setCertCredId(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="cert-cred-url" className="vm-field-label">
                VERIFICATION URL (HTTPS://...)
              </label>
              <input
                id="cert-cred-url"
                type="url"
                placeholder="https://..."
                className="vm-input-light"
                value={certCredUrl}
                onChange={(e) => setCertCredUrl(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="cert-skills" className="vm-field-label">
                SKILLS COVERED (COMMA SEPARATED)
              </label>
              <input
                id="cert-skills"
                type="text"
                className="vm-input-light"
                value={certSkills}
                onChange={(e) => setCertSkills(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="cert-desc" className="vm-field-label">
                DESCRIPTION
              </label>
              <textarea
                id="cert-desc"
                rows={3}
                className="vm-input-light"
                value={certDesc}
                onChange={(e) => setCertDesc(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="cert-file" className="vm-field-label">
                UPLOAD CERTIFICATE PDF OR IMAGE (PNG/JPG/WEBP, MAX 4 MB)
              </label>
              <input
                id="cert-file"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="vm-input-light"
                onChange={(e) => setCertFile(e.target.files?.[0] || null)}
              />
            </div>
            <button type="submit" className="vm-btn-pill-dark">
              PUBLISH CERTIFICATE / BADGE
            </button>
          </form>

          <div className="vm-admin-box-maroon">
            <span className="vm-section-kicker">
              PUBLISHED CERTIFICATES &amp; BADGES
            </span>
            {overview?.certificates.map((cert) => (
              <div key={cert.id} className="vm-admin-row-light">
                <div>
                  <div className="font-mono-meta" style={{ fontSize: '11px', opacity: 0.75 }}>
                    {cert.kind} · {cert.issuer} · {cert.issued_date}
                  </div>
                  <strong>{cert.title}</strong>
                  {cert.credential_id && (
                    <div className="font-mono-meta" style={{ fontSize: '11px', marginTop: '4px' }}>
                      ID: {cert.credential_id}
                    </div>
                  )}
                  {cert.file_name && (
                    <div style={{ marginTop: '8px' }}>
                      <a
                        href={`/media/certificates/${encodeURIComponent(
                          cert.file_name
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="vm-pill-tag vm-pill-tag-light-action"
                      >
                        INSPECT FILE ↗
                      </a>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="vm-btn-pill-light vm-btn-pill-outline-light"
                  onClick={() => handleDeleteCertificate(cert.id)}
                >
                  DELETE
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* ROW 3: PROJECTS & SECURITY */}
        <div className="vm-admin-grid">
          <div className="vm-admin-box-alabaster">
            <form
              onSubmit={handleAddProject}
              style={{
                paddingBottom: '24px',
                marginBottom: '24px',
                borderBottom: '2px solid var(--maroon)',
              }}
            >
              <span className="vm-section-kicker">04 // ADD PROJECT ENTRY</span>
              <div className="vm-field-group">
                <label htmlFor="proj-title" className="vm-field-label">
                  PROJECT TITLE
                </label>
                <input
                  id="proj-title"
                  type="text"
                  required
                  className="vm-input-light"
                  value={projTitle}
                  onChange={(e) => setProjTitle(e.target.value)}
                />
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '12px',
                }}
              >
                <div className="vm-field-group">
                  <label htmlFor="proj-period" className="vm-field-label">
                    PERIOD
                  </label>
                  <input
                    id="proj-period"
                    type="text"
                    required
                    className="vm-input-light"
                    value={projPeriod}
                    onChange={(e) => setProjPeriod(e.target.value)}
                  />
                </div>
                <div className="vm-field-group">
                  <label htmlFor="proj-cat" className="vm-field-label">
                    CATEGORY
                  </label>
                  <input
                    id="proj-cat"
                    type="text"
                    required
                    className="vm-input-light"
                    value={projCategory}
                    onChange={(e) => setProjCategory(e.target.value)}
                  />
                </div>
              </div>
              <div className="vm-field-group">
                <label htmlFor="proj-metric" className="vm-field-label">
                  HEADLINE METRIC / TAG
                </label>
                <input
                  id="proj-metric"
                  type="text"
                  required
                  className="vm-input-light"
                  value={projMetric}
                  onChange={(e) => setProjMetric(e.target.value)}
                />
              </div>
              <div className="vm-field-group">
                <label htmlFor="proj-stack" className="vm-field-label">
                  TECH STACK (COMMA SEPARATED)
                </label>
                <input
                  id="proj-stack"
                  type="text"
                  required
                  className="vm-input-light"
                  value={projStack}
                  onChange={(e) => setProjStack(e.target.value)}
                />
              </div>
              <div className="vm-field-group">
                <label htmlFor="proj-url" className="vm-field-label">
                  REPOSITORY URL (OPTIONAL)
                </label>
                <input
                  id="proj-url"
                  type="url"
                  placeholder="https://github.com/..."
                  className="vm-input-light"
                  value={projRepoUrl}
                  onChange={(e) => setProjRepoUrl(e.target.value)}
                />
              </div>
              <div className="vm-field-group">
                <label htmlFor="proj-sum" className="vm-field-label">
                  SUMMARY
                </label>
                <textarea
                  id="proj-sum"
                  rows={3}
                  required
                  className="vm-input-light"
                  value={projSummary}
                  onChange={(e) => setProjSummary(e.target.value)}
                />
              </div>
              <button type="submit" className="vm-btn-pill-dark">
                ADD PROJECT
              </button>
            </form>

            <span className="vm-section-kicker">EXISTING PROJECTS</span>
            {overview?.projects.map((p) => (
              <div key={p.id} className="vm-admin-row">
                <div>
                  <div className="font-mono-meta" style={{ fontSize: '11px', opacity: 0.75 }}>
                    {p.category} · {p.period}
                  </div>
                  <strong>{p.title}</strong>
                </div>
                <button
                  type="button"
                  className="vm-btn-pill-dark vm-btn-pill-outline-dark"
                  onClick={() => handleDeleteProject(p.id)}
                >
                  DELETE
                </button>
              </div>
            ))}
          </div>

          <div className="vm-admin-box-maroon">
            <form
              onSubmit={handleChangePassword}
              style={{
                paddingBottom: '24px',
                marginBottom: '24px',
                borderBottom: '2px solid var(--alabaster)',
              }}
            >
              <span className="vm-section-kicker">
                05 // ROTATE ADMIN PASSWORD
              </span>
              <div className="vm-field-group">
                <label htmlFor="curr-pass" className="vm-field-label">
                  CURRENT PASSWORD
                </label>
                <input
                  id="curr-pass"
                  type="password"
                  required
                  className="vm-input-dark"
                  value={currPass}
                  onChange={(e) => setCurrPass(e.target.value)}
                />
              </div>
              <div className="vm-field-group">
                <label htmlFor="next-pass" className="vm-field-label">
                  NEW PASSWORD (12+ CHARS, UPPER, LOWER, DIGIT, SYMBOL)
                </label>
                <input
                  id="next-pass"
                  type="password"
                  required
                  minLength={12}
                  className="vm-input-dark"
                  value={nextPass}
                  onChange={(e) => setNextPass(e.target.value)}
                />
              </div>
              <button type="submit" className="vm-btn-pill-light">
                ROTATE PASSWORD
              </button>
            </form>

            {/* TOTP MFA + SESSION ROTATION */}
            <div
              style={{
                paddingBottom: '24px',
                marginBottom: '24px',
                borderBottom: '2px solid var(--alabaster)',
              }}
            >
              <span className="vm-section-kicker">
                06 // TWO-FACTOR AUTHENTICATION (TOTP MFA) &amp; SESSION
              </span>
              <p className="font-mono-meta" style={{ fontSize: '12px', marginBottom: '14px' }}>
                MFA STATUS: {overview?.mfaEnabled ? 'ENABLED (RFC 6238)' : 'DISABLED'}
              </p>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '16px' }}>
                <button
                  type="button"
                  className="vm-btn-pill-light vm-btn-pill-outline-light"
                  onClick={handleRefreshSession}
                >
                  ROTATE SESSION
                </button>
                {!overview?.mfaEnabled && (
                  <button
                    type="button"
                    className="vm-btn-pill-light"
                    onClick={handleMfaSetup}
                  >
                    SETUP AUTHENTICATOR MFA
                  </button>
                )}
              </div>

              {mfaSetupSecret && !overview?.mfaEnabled && (
                <form onSubmit={handleMfaEnable} style={{ marginTop: '12px' }}>
                  <div className="vm-field-group">
                    <span className="vm-field-label">SECRET KEY (BASE32)</span>
                    <input
                      type="text"
                      readOnly
                      className="vm-input-dark"
                      value={mfaSetupSecret}
                    />
                  </div>
                  {mfaSetupUri && (
                    <div className="vm-field-group">
                      <span className="vm-field-label">OTPAUTH URI</span>
                      <input
                        type="text"
                        readOnly
                        className="vm-input-dark"
                        value={mfaSetupUri}
                      />
                    </div>
                  )}
                  <div className="vm-field-group">
                    <label htmlFor="mfa-verify-code" className="vm-field-label">
                      VERIFY 6-DIGIT CODE TO ENABLE
                    </label>
                    <input
                      id="mfa-verify-code"
                      type="text"
                      inputMode="numeric"
                      pattern="^\d{6}$"
                      maxLength={6}
                      required
                      className="vm-input-dark"
                      value={mfaVerifyCode}
                      onChange={(e) => setMfaVerifyCode(e.target.value)}
                    />
                  </div>
                  <button type="submit" className="vm-btn-pill-light">
                    ACTIVATE MFA
                  </button>
                </form>
              )}

              {overview?.mfaEnabled && (
                <form onSubmit={handleMfaDisable} style={{ marginTop: '12px' }}>
                  <div className="vm-field-group">
                    <label htmlFor="mfa-dis-pass" className="vm-field-label">
                      PASSWORD TO DISABLE MFA
                    </label>
                    <input
                      id="mfa-dis-pass"
                      type="password"
                      required
                      className="vm-input-dark"
                      value={mfaDisablePass}
                      onChange={(e) => setMfaDisablePass(e.target.value)}
                    />
                  </div>
                  <div className="vm-field-group">
                    <label htmlFor="mfa-dis-code" className="vm-field-label">
                      CURRENT 6-DIGIT MFA CODE
                    </label>
                    <input
                      id="mfa-dis-code"
                      type="text"
                      inputMode="numeric"
                      pattern="^\d{6}$"
                      maxLength={6}
                      required
                      className="vm-input-dark"
                      value={mfaDisableCode}
                      onChange={(e) => setMfaDisableCode(e.target.value)}
                    />
                  </div>
                  <button
                    type="submit"
                    className="vm-btn-pill-light vm-btn-pill-outline-light"
                  >
                    DISABLE MFA
                  </button>
                </form>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
                marginBottom: '10px',
              }}
            >
              <div>
                <span className="vm-section-kicker" style={{ marginBottom: '2px' }}>
                  RECENT SECURITY AUDIT LOG
                </span>
                {overview?.auditChainStatus && (
                  <div className="font-mono-meta" style={{ fontSize: '11px', opacity: 0.85 }}>
                    HASH CHAIN:{' '}
                    {overview.auditChainStatus.valid ? 'VERIFIED' : 'ALERT'} (
                    {overview.auditChainStatus.checkedEntries} CHAINED)
                  </div>
                )}
              </div>
              <a
                href="/api/admin/audit-logs/export"
                className="vm-pill-tag vm-pill-tag-light-action"
              >
                EXPORT SIEM JSON
              </a>
            </div>
            {overview?.auditLogs.map((log) => (
              <div key={log.id} className="vm-admin-row-light">
                <div>
                  <div className="font-mono-meta" style={{ fontSize: '11px', opacity: 0.75 }}>
                    {log.resource_type}
                  </div>
                  <span className="font-mono-meta">{log.action}</span>
                </div>
                <div className="font-mono-meta" style={{ fontSize: '11px' }}>
                  {log.created_at}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
};
