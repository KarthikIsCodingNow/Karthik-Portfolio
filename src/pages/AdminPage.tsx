import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';
import {
  AuditLogItem,
  CertificateItem,
  CgpaEntry,
  PortfolioProfile,
  ProjectItem,
  ResumeSnapshotItem,
  SiteCustomization,
} from '../types/portfolio';
import { DEFAULT_CUSTOMIZATION } from '../utils/customizerCatalog';
import { FrontendCustomizerStudio } from '../components/FrontendCustomizerStudio';
import { searchAdminRecommendations } from '../utils/adminSearchIndex';
import { prepareImageForUpload } from '../utils/imagePrepare';
import {
  buildHeroPortraitHaloFile,
  buildHeroTitleSpriteFile,
  computeHeroPortraitHaloHash,
  computeHeroTitleSpriteHash,
} from '../utils/titleSpritePrepare';
import { ReorderModal, ReorderableItem } from '../components/ReorderModal';
import { ResumeSheetPreview } from '../components/ResumeSheetPreview';
import { ClipboardFileZone } from '../components/ClipboardFileZone';
import { PasswordInput } from '../components/PasswordInput';

interface AdminPageProps {
  currentRoute: string;
  onNavigate: (path: string) => void;
  onPortfolioUpdated: () => Promise<void>;
  onPreviewCustomization: (next: SiteCustomization) => void;
  activeVersion?: 'v1' | 'v2' | 'v3';
  onVersionSaved?: (nextVersion: 'v1' | 'v2' | 'v3') => Promise<void>;
  onSwitchAdminUi?: (ui: 'v1' | 'v2') => void;
}

interface AdminOverview {
  activeVersion?: 'v1' | 'v2' | 'v3';
  profile: PortfolioProfile;
  cgpaHistory: CgpaEntry[];
  certificates: CertificateItem[];
  projects: ProjectItem[];
  auditLogs: AuditLogItem[];
  customization?: SiteCustomization;
  auditChainStatus?: { valid: boolean; checkedEntries: number };
  mfaEnabled?: boolean;
}

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

async function safeParseJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return {
      error:
        res.status === 413
          ? 'File exceeds maximum upload limit (4 MB).'
          : `Server returned status ${res.status}.`,
    };
  }
}

export const AdminPage: React.FC<AdminPageProps> = ({
  currentRoute,
  onNavigate,
  onPortfolioUpdated,
  onPreviewCustomization,
  activeVersion = 'v1',
  onVersionSaved,
  onSwitchAdminUi,
}) => {
  const [pathname, searchPart] = currentRoute.split('?');
  const searchParams = useMemo(
    () => new URLSearchParams(searchPart || ''),
    [searchPart]
  );
  const initialCustomQuery = searchParams.get('q') || '';

  const [csrfToken, setCsrfToken] = useState<string>('');
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminEmail, setAdminEmail] = useState('');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [liveVersion, setLiveVersion] = useState<'v1' | 'v2' | 'v3'>(activeVersion);
  const [versionSaving, setVersionSaving] = useState(false);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Global Google-style Admin search state
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // Auth & MFA state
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

  // Education state (B.Tech, Inter, School)
  const [currentCgpa, setCurrentCgpa] = useState('');
  const [cgpaScale, setCgpaScale] = useState('10');
  const [currentSemester, setCurrentSemester] = useState('');
  const [availabilityStatus, setAvailabilityStatus] = useState('');
  const [objective, setObjective] = useState('');

  const [interInstitution, setInterInstitution] = useState('Sr Junior College');
  const [interBoard, setInterBoard] = useState('Senior Secondary (XII) · BIEAP');
  const [interStream, setInterStream] = useState('Science');
  const [interScore, setInterScore] = useState('94.90%');
  const [interYear, setInterYear] = useState('2024');

  const [schoolInstitution, setSchoolInstitution] = useState("Nri's Indian Springs");
  const [schoolBoard, setSchoolBoard] = useState('Secondary (X) · BSEAP');
  const [schoolScore, setSchoolScore] = useState('95.83%');
  const [schoolYear, setSchoolYear] = useState('2022');

  // Semester CGPA state
  const [semLabel, setSemLabel] = useState('');
  const [semSgpa, setSemSgpa] = useState('');
  const [semCgpa, setSemCgpa] = useState('');
  const [semCredits, setSemCredits] = useState('');
  const [semDate, setSemDate] = useState('Nov 2026');
  const [semNotes, setSemNotes] = useState('');

  // Certifications state
  const [certTitle, setCertTitle] = useState('');
  const [certKind, setCertKind] = useState<'certificate' | 'badge'>('certificate');
  const [certIssuer, setCertIssuer] = useState('');
  const [certDate, setCertDate] = useState('Nov 2026');
  const [certCredId, setCertCredId] = useState('');
  const [certCredUrl, setCertCredUrl] = useState('');
  const [certSkills, setCertSkills] = useState('');
  const [certDesc, setCertDesc] = useState('');
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certLogo, setCertLogo] = useState<File | null>(null);
  const [certSubmitting, setCertSubmitting] = useState(false);
  const certFileInputRef = useRef<HTMLInputElement | null>(null);
  const certLogoInputRef = useRef<HTMLInputElement | null>(null);

  // Edit existing certification state
  const [editingCertId, setEditingCertId] = useState<number | null>(null);
  const [editCertTitle, setEditCertTitle] = useState('');
  const [editCertKind, setEditCertKind] = useState<'certificate' | 'badge'>('certificate');
  const [editCertIssuer, setEditCertIssuer] = useState('');
  const [editCertDate, setEditCertDate] = useState('');
  const [editCertCredId, setEditCertCredId] = useState('');
  const [editCertCredUrl, setEditCertCredUrl] = useState('');
  const [editCertSkills, setEditCertSkills] = useState('');
  const [editCertDesc, setEditCertDesc] = useState('');
  const [editCertFile, setEditCertFile] = useState<File | null>(null);
  const [editCertRemoveFile, setEditCertRemoveFile] = useState(false);
  const [editCertLogo, setEditCertLogo] = useState<File | null>(null);
  const [editCertRemoveLogo, setEditCertRemoveLogo] = useState(false);
  const [editCertSubmitting, setEditCertSubmitting] = useState(false);
  const editCertFileInputRef = useRef<HTMLInputElement | null>(null);
  const editCertLogoInputRef = useRef<HTMLInputElement | null>(null);

  // Projects state
  const [projTitle, setProjTitle] = useState('');
  const [projPeriod, setProjPeriod] = useState('Nov 2026');
  const [projCategory, setProjCategory] = useState('Engineering');
  const [projMetric, setProjMetric] = useState('');
  const [projStack, setProjStack] = useState('');
  const [projRepoUrl, setProjRepoUrl] = useState('');
  const [projSummary, setProjSummary] = useState('');
  const [projImage, setProjImage] = useState<File | null>(null);
  const [projSubmitting, setProjSubmitting] = useState(false);
  const projImageInputRef = useRef<HTMLInputElement | null>(null);

  // Edit existing project state
  const [editingProjId, setEditingProjId] = useState<number | null>(null);
  const [editProjTitle, setEditProjTitle] = useState('');
  const [editProjPeriod, setEditProjPeriod] = useState('');
  const [editProjCategory, setEditProjCategory] = useState('');
  const [editProjMetric, setEditProjMetric] = useState('');
  const [editProjStack, setEditProjStack] = useState('');
  const [editProjRepoUrl, setEditProjRepoUrl] = useState('');
  const [editProjSummary, setEditProjSummary] = useState('');
  const [editProjImage, setEditProjImage] = useState<File | null>(null);
  const [editProjRemoveImage, setEditProjRemoveImage] = useState(false);
  const [editProjSubmitting, setEditProjSubmitting] = useState(false);
  const editProjImageInputRef = useRef<HTMLInputElement | null>(null);

  // Password rotation & customizer state
  const [currPass, setCurrPass] = useState('');
  const [nextPass, setNextPass] = useState('');
  const [customDraft, setCustomDraft] = useState<SiteCustomization>(
    DEFAULT_CUSTOMIZATION
  );
  const [savedCustomization, setSavedCustomization] = useState<SiteCustomization>(
    DEFAULT_CUSTOMIZATION
  );
  const [savingCustom, setSavingCustom] = useState(false);

  // List reorder modal state
  const [reorderTarget, setReorderTarget] = useState<
    'certificates' | 'projects' | 'cgpa' | null
  >(null);
  const [reorderSaving, setReorderSaving] = useState(false);

  // Resume Maker snapshots (max 2 stored: current + previous)
  const [resumeSnapshots, setResumeSnapshots] = useState<ResumeSnapshotItem[]>([]);
  const [selectedResumeIdx, setSelectedResumeIdx] = useState<number>(0);
  const [resumeGenerating, setResumeGenerating] = useState(false);
  const [resumePublishingId, setResumePublishingId] = useState<number | null>(null);

  const recommendations = useMemo(
    () =>
      searchAdminRecommendations(
        globalQuery,
        overview?.certificates || [],
        overview?.projects || []
      ),
    [globalQuery, overview?.certificates, overview?.projects]
  );

  useEffect(() => {
    setHighlightedIdx(0);
  }, [globalQuery]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const refreshCsrf = useCallback(async (): Promise<{
    csrfToken: string;
    authenticated: boolean;
    email?: string;
  }> => {
    const res = await fetch('/api/auth/csrf', { credentials: 'include' });
    const body = (await safeParseJson(res)) as {
      csrfToken?: string;
      authenticated?: boolean;
      email?: string;
    };
    const token = body.csrfToken || '';
    setCsrfToken(token);
    return {
      csrfToken: token,
      authenticated: Boolean(body.authenticated),
      email: body.email,
    };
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
    if (data.activeVersion === 'v1' || data.activeVersion === 'v2' || data.activeVersion === 'v3') {
      setLiveVersion(data.activeVersion);
    }
    setCurrentCgpa(
      data.profile.current_cgpa !== null && data.profile.current_cgpa !== undefined
        ? String(data.profile.current_cgpa)
        : ''
    );
    setCgpaScale(String(data.profile.cgpa_scale));
    setCurrentSemester(data.profile.current_semester);
    setAvailabilityStatus(data.profile.availability_status);
    setObjective(data.profile.objective);

    setInterInstitution(data.profile.inter_institution || 'Sr Junior College');
    setInterBoard(
      data.profile.inter_board || 'Senior Secondary (XII) · BIEAP'
    );
    setInterStream(data.profile.inter_stream || 'Science');
    setInterScore(data.profile.inter_score || '94.90%');
    setInterYear(data.profile.inter_year || '2024');

    setSchoolInstitution(
      data.profile.school_institution || "Nri's Indian Springs"
    );
    setSchoolBoard(data.profile.school_board || 'Secondary (X) · BSEAP');
    setSchoolScore(data.profile.school_score || '95.83%');
    setSchoolYear(data.profile.school_year || '2022');

    if (data.customization) {
      const merged = { ...DEFAULT_CUSTOMIZATION, ...data.customization };
      setCustomDraft(merged);
      setSavedCustomization(merged);
      onPreviewCustomization(merged);
    }

    try {
      const snapRes = await fetch('/api/admin/resume-snapshots', {
        credentials: 'include',
      });
      if (snapRes.ok) {
        const snapBody = (await snapRes.json()) as {
          snapshots?: ResumeSnapshotItem[];
        };
        setResumeSnapshots(snapBody.snapshots || []);
        setSelectedResumeIdx(0);
      }
    } catch {
      // Optional resume snapshot fetch does not block overview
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

  // Clear banners when switching pages
  useEffect(() => {
    clearFeedback();
  }, [pathname]);

  const handleSelectRecommendation = (targetRoute: string) => {
    setSearchFocused(false);
    setGlobalQuery('');
    onNavigate(targetRoute);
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
      const data = (await safeParseJson(res)) as {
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
    const data = (await safeParseJson(res)) as { message?: string; error?: string };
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
    const data = (await safeParseJson(res)) as { reset?: boolean; error?: string };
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
    onNavigate('/admin');
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const res = await fetch('/api/admin/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': token,
        },
        body: JSON.stringify({
          currentCgpa: currentCgpa.trim() === '' ? null : Number(currentCgpa),
          cgpaScale: Number(cgpaScale),
          currentSemester,
          availabilityStatus,
          objective,
          interInstitution,
          interBoard,
          interStream,
          interScore,
          interYear,
          schoolInstitution,
          schoolBoard,
          schoolScore,
          schoolYear,
        }),
      });
      const data = (await safeParseJson(res)) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to save academic changes.');
        return;
      }
      await loadOverview();
      await onPortfolioUpdated();
      setStatusMsg('CHANGES SAVED & SYNCED TO LIVE PORTFOLIO.');
    } catch {
      setErrorMsg('NETWORK ERROR WHILE SAVING CHANGES.');
    }
  };

  const handleAddCgpa = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const res = await fetch('/api/admin/cgpa', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': token,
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
      const data = (await safeParseJson(res)) as { error?: string };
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
      setStatusMsg('SEMESTER CGPA RECORDED & SYNCED.');
    } catch {
      setErrorMsg('NETWORK ERROR RECORDING SEMESTER CGPA.');
    }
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

  const buildCertificateFormData = (fields: {
    title: string;
    kind: 'certificate' | 'badge';
    issuer: string;
    issuedDate: string;
    credentialId: string;
    credentialUrl: string;
    skills: string;
    description: string;
    file: File | null;
    removeFile?: boolean;
    logo: File | null;
    removeLogo?: boolean;
  }): FormData => {
    const trimmedUrl = fields.credentialUrl.trim();
    const normalizedUrl =
      trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)
        ? `https://${trimmedUrl}`
        : trimmedUrl;

    const formData = new FormData();
    formData.append('title', fields.title.trim());
    formData.append('kind', fields.kind);
    formData.append('issuer', fields.issuer.trim());
    formData.append('issuedDate', fields.issuedDate.trim());
    formData.append('credentialId', fields.credentialId.trim());
    formData.append('credentialUrl', normalizedUrl);
    formData.append('skills', fields.skills.trim());
    formData.append('description', fields.description.trim());
    if (fields.file) {
      formData.append('file', fields.file);
    } else if (fields.removeFile) {
      formData.append('removeFile', 'true');
    }
    if (fields.logo) {
      formData.append('logo', fields.logo);
    } else if (fields.removeLogo) {
      formData.append('removeLogo', 'true');
    }
    return formData;
  };

  const getActiveHaloHex = () =>
    customDraft.accentColor || overview?.customization?.accentColor || '#D96B43';

  const handleAddCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const haloHex = getActiveHaloHex();
    const preparedLogo = certLogo
      ? await prepareImageForUpload(certLogo, haloHex)
      : null;
    const preparedFile =
      certFile && certFile.type.startsWith('image/')
        ? await prepareImageForUpload(certFile)
        : certFile;

    if (preparedFile && preparedFile.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('CERTIFICATE FILE EXCEEDS MAXIMUM ALLOWED SIZE OF 4 MB.');
      return;
    }
    if (preparedLogo && preparedLogo.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('LOGO IMAGE EXCEEDS MAXIMUM ALLOWED SIZE OF 4 MB.');
      return;
    }

    setCertSubmitting(true);
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const formData = buildCertificateFormData({
        title: certTitle,
        kind: certKind,
        issuer: certIssuer,
        issuedDate: certDate,
        credentialId: certCredId,
        credentialUrl: certCredUrl,
        skills: certSkills,
        description: certDesc,
        file: preparedFile,
        logo: preparedLogo,
      });

      const res = await fetch('/api/admin/certificates', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': token },
        body: formData,
      });
      const data = (await safeParseJson(res)) as { error?: string };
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
      setCertLogo(null);
      if (certFileInputRef.current) certFileInputRef.current.value = '';
      if (certLogoInputRef.current) certLogoInputRef.current.value = '';
      await loadOverview();
      await onPortfolioUpdated();
      setStatusMsg('CERTIFICATE / BADGE PUBLISHED TO LIVE PORTFOLIO.');
    } catch {
      setErrorMsg('NETWORK OR UPLOAD ERROR WHILE PUBLISHING CERTIFICATE.');
    } finally {
      setCertSubmitting(false);
    }
  };

  const startEditCertificate = (cert: CertificateItem) => {
    clearFeedback();
    setEditingCertId(cert.id);
    setEditCertTitle(cert.title);
    setEditCertKind(cert.kind);
    setEditCertIssuer(cert.issuer);
    setEditCertDate(cert.issued_date);
    setEditCertCredId(cert.credential_id || '');
    setEditCertCredUrl(cert.credential_url || '');
    setEditCertSkills(cert.skills || '');
    setEditCertDesc(cert.description || '');
    setEditCertFile(null);
    setEditCertRemoveFile(false);
    setEditCertLogo(null);
    setEditCertRemoveLogo(false);
    if (editCertFileInputRef.current) editCertFileInputRef.current.value = '';
    if (editCertLogoInputRef.current) editCertLogoInputRef.current.value = '';
  };

  const cancelEditCertificate = () => {
    setEditingCertId(null);
    setEditCertFile(null);
    setEditCertRemoveFile(false);
    setEditCertLogo(null);
    setEditCertRemoveLogo(false);
    if (editCertFileInputRef.current) editCertFileInputRef.current.value = '';
    if (editCertLogoInputRef.current) editCertLogoInputRef.current.value = '';
  };

  const handleSaveCertificateEdit = async (e: React.FormEvent, certId: number) => {
    e.preventDefault();
    clearFeedback();

    const haloHex = getActiveHaloHex();
    const preparedLogo = editCertLogo
      ? await prepareImageForUpload(editCertLogo, haloHex)
      : null;
    const preparedFile =
      editCertFile && editCertFile.type.startsWith('image/')
        ? await prepareImageForUpload(editCertFile)
        : editCertFile;

    if (preparedFile && preparedFile.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('REPLACEMENT FILE EXCEEDS MAXIMUM ALLOWED SIZE OF 4 MB.');
      return;
    }
    if (preparedLogo && preparedLogo.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('REPLACEMENT LOGO EXCEEDS MAXIMUM ALLOWED SIZE OF 4 MB.');
      return;
    }

    setEditCertSubmitting(true);
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const formData = buildCertificateFormData({
        title: editCertTitle,
        kind: editCertKind,
        issuer: editCertIssuer,
        issuedDate: editCertDate,
        credentialId: editCertCredId,
        credentialUrl: editCertCredUrl,
        skills: editCertSkills,
        description: editCertDesc,
        file: preparedFile,
        removeFile: editCertRemoveFile,
        logo: preparedLogo,
        removeLogo: editCertRemoveLogo,
      });

      const res = await fetch(`/api/admin/certificates/${certId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'X-CSRF-Token': token },
        body: formData,
      });
      const data = (await safeParseJson(res)) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to update certificate.');
        return;
      }

      cancelEditCertificate();
      await loadOverview();
      await onPortfolioUpdated();
      setStatusMsg('CERTIFICATE / BADGE UPDATED ON LIVE PORTFOLIO.');
    } catch {
      setErrorMsg('NETWORK OR UPLOAD ERROR WHILE UPDATING CERTIFICATE.');
    } finally {
      setEditCertSubmitting(false);
    }
  };

  const handleDeleteCertificate = async (id: number) => {
    clearFeedback();
    const token = csrfToken || (await refreshCsrf()).csrfToken;
    const res = await fetch(`/api/admin/certificates/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'X-CSRF-Token': token },
    });
    if (!res.ok) {
      setErrorMsg('Unable to delete certificate.');
      return;
    }
    if (editingCertId === id) {
      cancelEditCertificate();
    }
    await loadOverview();
    await onPortfolioUpdated();
    setStatusMsg('CERTIFICATE REMOVED.');
  };

  const buildProjectFormData = (fields: {
    title: string;
    period: string;
    category: string;
    metric: string;
    stack: string;
    repoUrl: string;
    summary: string;
    image: File | null;
    removeImage?: boolean;
  }): FormData => {
    const trimmedRepo = fields.repoUrl.trim();
    const normalizedRepo =
      trimmedRepo && !/^https?:\/\//i.test(trimmedRepo)
        ? `https://${trimmedRepo}`
        : trimmedRepo;

    const formData = new FormData();
    formData.append('title', fields.title.trim());
    formData.append('period', fields.period.trim());
    formData.append('category', fields.category.trim());
    formData.append('metric', fields.metric.trim());
    formData.append('stack', fields.stack.trim());
    formData.append('repoUrl', normalizedRepo);
    formData.append('summary', fields.summary.trim());
    if (fields.image) {
      formData.append('image', fields.image);
    } else if (fields.removeImage) {
      formData.append('removeImage', 'true');
    }
    return formData;
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const haloHex = getActiveHaloHex();
    const preparedImage = projImage
      ? await prepareImageForUpload(projImage, haloHex)
      : null;
    if (preparedImage && preparedImage.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('PROJECT IMAGE EXCEEDS MAXIMUM ALLOWED SIZE OF 4 MB.');
      return;
    }

    setProjSubmitting(true);
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const formData = buildProjectFormData({
        title: projTitle,
        period: projPeriod,
        category: projCategory,
        metric: projMetric,
        stack: projStack,
        repoUrl: projRepoUrl,
        summary: projSummary,
        image: preparedImage,
      });

      const res = await fetch('/api/admin/projects', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': token },
        body: formData,
      });
      const data = (await safeParseJson(res)) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to add project.');
        return;
      }
      setProjTitle('');
      setProjMetric('');
      setProjStack('');
      setProjRepoUrl('');
      setProjSummary('');
      setProjImage(null);
      if (projImageInputRef.current) projImageInputRef.current.value = '';
      await loadOverview();
      await onPortfolioUpdated();
      setStatusMsg('PROJECT ADDED TO PUBLIC PORTFOLIO.');
    } catch {
      setErrorMsg('NETWORK ERROR ADDING PROJECT.');
    } finally {
      setProjSubmitting(false);
    }
  };

  const startEditProject = (project: ProjectItem) => {
    clearFeedback();
    setEditingProjId(project.id);
    setEditProjTitle(project.title);
    setEditProjPeriod(project.period);
    setEditProjCategory(project.category);
    setEditProjMetric(project.metric);
    setEditProjStack(project.stack);
    setEditProjRepoUrl(project.repo_url || '');
    setEditProjSummary(project.summary);
    setEditProjImage(null);
    setEditProjRemoveImage(false);
    if (editProjImageInputRef.current) editProjImageInputRef.current.value = '';
  };

  const cancelEditProject = () => {
    setEditingProjId(null);
    setEditProjImage(null);
    setEditProjRemoveImage(false);
    if (editProjImageInputRef.current) editProjImageInputRef.current.value = '';
  };

  const handleSaveProjectEdit = async (e: React.FormEvent, projectId: number) => {
    e.preventDefault();
    clearFeedback();
    const haloHex = getActiveHaloHex();
    const preparedImage = editProjImage
      ? await prepareImageForUpload(editProjImage, haloHex)
      : null;
    if (preparedImage && preparedImage.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('PROJECT IMAGE EXCEEDS MAXIMUM ALLOWED SIZE OF 4 MB.');
      return;
    }

    setEditProjSubmitting(true);
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const formData = buildProjectFormData({
        title: editProjTitle,
        period: editProjPeriod,
        category: editProjCategory,
        metric: editProjMetric,
        stack: editProjStack,
        repoUrl: editProjRepoUrl,
        summary: editProjSummary,
        image: preparedImage,
        removeImage: editProjRemoveImage,
      });

      const res = await fetch(`/api/admin/projects/${projectId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'X-CSRF-Token': token },
        body: formData,
      });
      const data = (await safeParseJson(res)) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Failed to update project.');
        return;
      }

      cancelEditProject();
      await loadOverview();
      await onPortfolioUpdated();
      setStatusMsg('PROJECT UPDATED ON LIVE PORTFOLIO.');
    } catch {
      setErrorMsg('NETWORK OR UPLOAD ERROR WHILE UPDATING PROJECT.');
    } finally {
      setEditProjSubmitting(false);
    }
  };

  const handleDeleteProject = async (id: number) => {
    clearFeedback();
    const token = csrfToken || (await refreshCsrf()).csrfToken;
    const res = await fetch(`/api/admin/projects/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'X-CSRF-Token': token },
    });
    if (!res.ok) {
      setErrorMsg('Unable to delete project.');
      return;
    }
    if (editingProjId === id) {
      cancelEditProject();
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
    const data = (await safeParseJson(res)) as { error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Password change failed.');
      return;
    }
    setCurrPass('');
    setNextPass('');
    setStatusMsg('ADMIN PASSWORD ROTATED. OTHER SESSIONS REVOKED.');
  };

  const handleRefreshSession = async () => {
    clearFeedback();
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-CSRF-Token': csrfToken },
    });
    const data = (await safeParseJson(res)) as { csrfToken?: string; error?: string };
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
    const data = (await safeParseJson(res)) as {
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
    const data = (await safeParseJson(res)) as { error?: string };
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
    const data = (await safeParseJson(res)) as { error?: string };
    if (!res.ok) {
      setErrorMsg(data.error || 'Unable to disable MFA.');
      return;
    }
    setMfaDisablePass('');
    setMfaDisableCode('');
    await loadOverview();
    setStatusMsg('TOTP MFA DISABLED.');
  };

  const handleDraftCustomizationChange = (next: SiteCustomization) => {
    setCustomDraft(next);
    onPreviewCustomization(next);
  };

  const handleSaveCustomization = async () => {
    clearFeedback();
    setSavingCustom(true);
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      let payloadToSave: SiteCustomization = customDraft;

      const resolvedHaloColor = customDraft.heroHaloColor || customDraft.accentColor;
      const resolvedHaloIntensity = customDraft.heroHaloIntensity ?? 1;

      const spriteOptions = {
        line1: customDraft.heroTitleLine1,
        line2: customDraft.heroTitleLine2,
        displayFont: customDraft.displayFont,
        heroSizeVw: customDraft.heroSizeVw,
        textColor: customDraft.secondaryBg,
        haloColor: resolvedHaloColor,
        haloIntensity: resolvedHaloIntensity,
      };
      const expectedSpriteHash = computeHeroTitleSpriteHash(spriteOptions);
      const titleDirty =
        !customDraft.heroTitleSpriteUrl ||
        customDraft.heroTitleSpriteHash !== expectedSpriteHash ||
        customDraft.heroTitleLine1 !== savedCustomization.heroTitleLine1 ||
        customDraft.heroTitleLine2 !== savedCustomization.heroTitleLine2 ||
        customDraft.heroSizeVw !== savedCustomization.heroSizeVw ||
        customDraft.displayFont !== savedCustomization.displayFont ||
        customDraft.secondaryBg !== savedCustomization.secondaryBg ||
        resolvedHaloColor !==
          (savedCustomization.heroHaloColor || savedCustomization.accentColor) ||
        resolvedHaloIntensity !== (savedCustomization.heroHaloIntensity ?? 1);

      if (titleDirty) {
        try {
          const spriteFile = await buildHeroTitleSpriteFile(spriteOptions);
          if (spriteFile.size <= MAX_UPLOAD_BYTES) {
            const formData = new FormData();
            formData.append('kind', 'titleSprite');
            formData.append('file', spriteFile);
            const uploadRes = await fetch('/api/admin/site-asset', {
              method: 'POST',
              credentials: 'include',
              headers: { 'X-CSRF-Token': token },
              body: formData,
            });
            const uploadData = (await safeParseJson(uploadRes)) as { url?: string };
            if (uploadRes.ok && uploadData.url) {
              payloadToSave = {
                ...payloadToSave,
                heroTitleSpriteUrl: uploadData.url,
                heroTitleSpriteHash: expectedSpriteHash,
              };
            }
          }
        } catch {
          // Proceed cleanly if browser cannot pre-bake canvas sprite
        }
      }

      if (!payloadToSave.heroPortraitUrl) {
        payloadToSave = {
          ...payloadToSave,
          heroPortraitHaloUrl: '',
          heroPortraitHaloHash: '',
        };
      } else {
        const expectedPortraitHaloHash = computeHeroPortraitHaloHash(
          payloadToSave.heroPortraitUrl,
          resolvedHaloColor,
          resolvedHaloIntensity
        );
        const portraitHaloDirty =
          !payloadToSave.heroPortraitHaloUrl ||
          payloadToSave.heroPortraitHaloHash !== expectedPortraitHaloHash ||
          payloadToSave.heroPortraitUrl !== savedCustomization.heroPortraitUrl ||
          resolvedHaloColor !==
            (savedCustomization.heroHaloColor || savedCustomization.accentColor) ||
          resolvedHaloIntensity !== (savedCustomization.heroHaloIntensity ?? 1);

        if (portraitHaloDirty) {
          try {
            const haloFile = await buildHeroPortraitHaloFile(
              payloadToSave.heroPortraitUrl,
              resolvedHaloColor,
              resolvedHaloIntensity
            );
            if (haloFile.size <= MAX_UPLOAD_BYTES) {
              const formData = new FormData();
              formData.append('kind', 'portraitHalo');
              formData.append('file', haloFile);
              const uploadRes = await fetch('/api/admin/site-asset', {
                method: 'POST',
                credentials: 'include',
                headers: { 'X-CSRF-Token': token },
                body: formData,
              });
              const uploadData = (await safeParseJson(uploadRes)) as { url?: string };
              if (uploadRes.ok && uploadData.url) {
                payloadToSave = {
                  ...payloadToSave,
                  heroPortraitHaloUrl: uploadData.url,
                  heroPortraitHaloHash: expectedPortraitHaloHash,
                };
              }
            }
          } catch {
            // Proceed cleanly if browser cannot pre-bake portrait halo PNG
          }
        }
      }

      const res = await fetch('/api/admin/customization', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': token,
        },
        body: JSON.stringify(payloadToSave),
      });
      const data = (await safeParseJson(res)) as {
        error?: string;
        customization?: SiteCustomization;
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to save frontend customization.');
        return;
      }
      if (data.customization) {
        setCustomDraft(data.customization);
        setSavedCustomization(data.customization);
        onPreviewCustomization(data.customization);
      }
      await loadOverview();
      await onPortfolioUpdated();
      setStatusMsg('FRONTEND AESTHETICS, HERO TITLE SPRITE & COPY SAVED TO LIVE PORTFOLIO.');
    } finally {
      setSavingCustom(false);
    }
  };

  const handleUploadSiteAsset = async (
    kind: 'portrait' | 'banner' | 'resume',
    file: File
  ): Promise<string | null> => {
    clearFeedback();
    const haloHex = kind === 'portrait' ? getActiveHaloHex() : undefined;
    const preparedFile =
      kind === 'resume'
        ? file
        : await prepareImageForUpload(file, haloHex, {
            flushBottom: kind === 'portrait',
          });
    if (preparedFile.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('ASSET EXCEEDS MAXIMUM ALLOWED SIZE OF 4 MB.');
      return null;
    }
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const formData = new FormData();
      formData.append('kind', kind);
      formData.append('file', preparedFile);
      const res = await fetch('/api/admin/site-asset', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': token },
        body: formData,
      });
      const data = (await safeParseJson(res)) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setErrorMsg(data.error || 'Unable to upload asset.');
        return null;
      }
      setStatusMsg(
        `${kind.toUpperCase()} ASSET UPLOADED — CLICK "SAVE & PUBLISH" TO APPLY LIVE.`
      );
      return data.url;
    } catch {
      setErrorMsg('NETWORK OR UPLOAD ERROR WHILE UPLOADING ASSET.');
      return null;
    }
  };

  const handleSaveReorder = async (orderedIds: number[]) => {
    if (!reorderTarget) return;
    clearFeedback();
    setReorderSaving(true);
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const endpoint =
        reorderTarget === 'certificates'
          ? '/api/admin/certificates/reorder'
          : reorderTarget === 'projects'
            ? '/api/admin/projects/reorder'
            : '/api/admin/cgpa/reorder';
      const res = await fetch(endpoint, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': token,
        },
        body: JSON.stringify({ orderedIds }),
      });
      const data = (await safeParseJson(res)) as { error?: string };
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to save custom order.');
        return;
      }
      setReorderTarget(null);
      await loadOverview();
      await onPortfolioUpdated();
      setStatusMsg('DISPLAY ORDER UPDATED ON LIVE PORTFOLIO.');
    } catch {
      setErrorMsg('NETWORK ERROR WHILE SAVING ORDER.');
    } finally {
      setReorderSaving(false);
    }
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
      const data = (await safeParseJson(res)) as {
        error?: string;
        customization?: SiteCustomization;
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to reset customization.');
        return;
      }
      const next = data.customization || DEFAULT_CUSTOMIZATION;
      setCustomDraft(next);
      setSavedCustomization(next);
      onPreviewCustomization(next);
      await loadOverview();
      await onPortfolioUpdated();
      setStatusMsg('FRONTEND AESTHETICS RESET TO VELVET MAROON DEFAULTS.');
    } finally {
      setSavingCustom(false);
    }
  };

  const handleGenerateResume = async () => {
    clearFeedback();
    setResumeGenerating(true);
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const res = await fetch('/api/admin/resume-snapshots/generate', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRF-Token': token },
      });
      const data = (await safeParseJson(res)) as {
        error?: string;
        snapshots?: ResumeSnapshotItem[];
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to generate resume from portfolio DB.');
        return;
      }
      setResumeSnapshots(data.snapshots || []);
      setSelectedResumeIdx(0);
      setStatusMsg(
        'RESUME GENERATED IN MONOCHROME LATEX FORMAT (OLDER COPIES BEYOND CURRENT + PREVIOUS PURGED).'
      );
    } catch {
      setErrorMsg('NETWORK ERROR WHILE GENERATING RESUME.');
    } finally {
      setResumeGenerating(false);
    }
  };

  const downloadResumeTex = (snap: ResumeSnapshotItem) => {
    const blob = new Blob([snap.latex_source], {
      type: 'application/x-tex;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `karthikeya-ganugula-resume-${snap.version_label}.tex`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const copyResumeTex = async (snap: ResumeSnapshotItem) => {
    try {
      await navigator.clipboard.writeText(snap.latex_source);
      setStatusMsg(`COPIED ${snap.version_label} LATEX SOURCE TO CLIPBOARD.`);
    } catch {
      setErrorMsg('CLIPBOARD PERMISSION DENIED — USE DOWNLOAD .TEX INSTEAD.');
    }
  };

  const handleTogglePublishResume = async (snap: ResumeSnapshotItem) => {
    clearFeedback();
    setResumePublishingId(snap.id);
    const nextPublic = !snap.is_public;
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const res = await fetch(`/api/admin/resume-snapshots/${snap.id}/publish`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': token,
        },
        body: JSON.stringify({ isPublic: nextPublic }),
      });
      const data = (await safeParseJson(res)) as {
        error?: string;
        snapshots?: ResumeSnapshotItem[];
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Unable to update public resume toggle.');
        return;
      }
      setResumeSnapshots(data.snapshots || []);
      await onPortfolioUpdated();
      setStatusMsg(
        nextPublic
          ? `${snap.version_label} IS NOW LIVE AT /resume AND /resume.tex (PRINTABLE A4 + RAW LATEX).`
          : 'PUBLIC RESUME UNPUBLISHED — ONLY PRIVATE ADMIN PREVIEW IS ACTIVE.'
      );
    } catch {
      setErrorMsg('NETWORK ERROR WHILE UPDATING PUBLIC RESUME STATUS.');
    } finally {
      setResumePublishingId(null);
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
            certificate PDFs or badge images, customize frontend aesthetics, and
            manage projects.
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
                <PasswordInput
                  id="login-password"
                  required
                  toggleColor="var(--maroon)"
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
                    autoFocus
                    autoComplete="one-time-code"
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
                  <PasswordInput
                    id="reset-new-pass"
                    required
                    minLength={12}
                    toggleColor="var(--maroon)"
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

  const displayCgpa =
    overview?.profile.current_cgpa !== null &&
    overview?.profile.current_cgpa !== undefined
      ? `${overview.profile.current_cgpa.toFixed(2)} / ${overview.profile.cgpa_scale}`
      : 'NOT RECORDED';

  const breadcrumbs: Array<{ label: string; route: string }> = [
    { label: 'ADMIN', route: '/admin' },
  ];
  if (pathname.startsWith('/admin/education')) {
    breadcrumbs.push({ label: 'EDUCATION', route: '/admin/education' });
    if (pathname === '/admin/education/btech') {
      breadcrumbs.push({ label: 'B.TECH CSE (SRM AP)', route: '/admin/education/btech' });
    } else if (pathname === '/admin/education/inter') {
      breadcrumbs.push({ label: 'INTER (XII)', route: '/admin/education/inter' });
    } else if (pathname === '/admin/education/school') {
      breadcrumbs.push({ label: 'SCHOOL (X)', route: '/admin/education/school' });
    }
  } else if (pathname === '/admin/certifications') {
    breadcrumbs.push({ label: 'CERTIFICATIONS', route: '/admin/certifications' });
  } else if (pathname === '/admin/projects') {
    breadcrumbs.push({ label: 'PROJECTS', route: '/admin/projects' });
  } else if (pathname === '/admin/customizer') {
    breadcrumbs.push({ label: 'APPEARANCE & TEXT', route: '/admin/customizer' });
  } else if (pathname === '/admin/security') {
    breadcrumbs.push({ label: 'SECURITY & MFA', route: '/admin/security' });
  } else if (pathname === '/admin/audit') {
    breadcrumbs.push({ label: 'AUDIT LOGS', route: '/admin/audit' });
  } else if (pathname === '/admin/resume') {
    breadcrumbs.push({ label: 'RESUME MAKER', route: '/admin/resume' });
  } else if (pathname === '/admin/version') {
    breadcrumbs.push({ label: 'PORTFOLIO VERSION', route: '/admin/version' });
  }

  const handleSaveVersion = async (nextVersion: 'v1' | 'v2' | 'v3') => {
    clearFeedback();
    setVersionSaving(true);
    try {
      const token = csrfToken || (await refreshCsrf()).csrfToken;
      const res = await fetch('/api/admin/version', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': token,
        },
        body: JSON.stringify({ activeVersion: nextVersion }),
      });
      const body = await safeParseJson(res);
      if (!res.ok) {
        setErrorMsg(String(body.error || 'Failed to update portfolio version.'));
        return;
      }
      setLiveVersion(nextVersion);
      if (onVersionSaved) {
        await onVersionSaved(nextVersion);
      }
      await onPortfolioUpdated();
      const label =
        nextVersion === 'v1'
          ? 'Classic Velvet'
          : nextVersion === 'v2'
          ? 'Studio Vault'
          : 'Skies (V3.4.1 Interactive 3D)';
      setStatusMsg(
        `Live portfolio switched to ${nextVersion.toUpperCase()} (${label}).`
      );
    } catch {
      setErrorMsg('Failed to update portfolio version.');
    } finally {
      setVersionSaving(false);
    }
  };

  return (
    <main className="vm-admin-shell">
      <div className="vm-container">
        {/* TOP HEADER BAR */}
        <div className="vm-admin-topbar">
          <div>
            <span className="vm-section-kicker">
              AUTHENTICATED ADMINISTRATOR // {adminEmail}
            </span>
            <h1 className="vm-section-title">ADMIN VAULT</h1>
          </div>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            {onSwitchAdminUi && (
              <button
                type="button"
                className="vm-btn-pill-light vm-btn-pill-outline-light"
                onClick={() => onSwitchAdminUi('v2')}
              >
                OPEN V2 ADMIN UI
              </button>
            )}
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

        {/* GLOBAL GOOGLE-STYLE AUTOCOMPLETE SEARCH */}
        <div ref={searchBoxRef} className="vm-global-search-box">
          <Search size={18} className="vm-global-search-icon" aria-hidden="true" />
          <input
            id="admin-global-search"
            type="search"
            role="combobox"
            aria-expanded={searchFocused}
            aria-controls="admin-search-listbox"
            aria-label="Find any setting, education record, certificate, project, or theme element"
            className="vm-global-search-input"
            placeholder="Find anything in Admin (e.g. cgpa, b.tech, inter, school, certifications, hero title, colors, mfa)..."
            value={globalQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => {
              setGlobalQuery(e.target.value);
              setSearchFocused(true);
            }}
            onKeyDown={(e) => {
              if (!searchFocused || recommendations.length === 0) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setHighlightedIdx((prev) =>
                  prev + 1 < recommendations.length ? prev + 1 : 0
                );
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHighlightedIdx((prev) =>
                  prev - 1 >= 0 ? prev - 1 : recommendations.length - 1
                );
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const picked = recommendations[highlightedIdx];
                if (picked) handleSelectRecommendation(picked.targetRoute);
              } else if (e.key === 'Escape') {
                setSearchFocused(false);
              }
            }}
          />

          {searchFocused && recommendations.length > 0 && (
            <div
              id="admin-search-listbox"
              role="listbox"
              className="vm-search-dropdown"
            >
              {recommendations.map((rec, idx) => (
                <button
                  key={rec.id}
                  type="button"
                  role="option"
                  aria-selected={idx === highlightedIdx}
                  className="vm-search-option"
                  onMouseEnter={() => setHighlightedIdx(idx)}
                  onClick={() => handleSelectRecommendation(rec.targetRoute)}
                >
                  <div>
                    <div
                      className="font-mono-meta"
                      style={{ fontSize: '10px', opacity: 0.75 }}
                    >
                      {rec.breadcrumb}
                    </div>
                    <strong style={{ display: 'block', fontSize: '13px' }}>
                      {rec.title}
                    </strong>
                    <span style={{ fontSize: '12px', opacity: 0.85 }}>
                      {rec.description}
                    </span>
                  </div>
                  <span
                    className="vm-pill-tag"
                    style={{
                      borderColor: 'currentColor',
                      color: 'inherit',
                      flexShrink: 0,
                    }}
                  >
                    {rec.categoryTag} →
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* BREADCRUMB & BACK NAVIGATION */}
        {pathname !== '/admin' && (
          <div className="vm-admin-breadcrumb">
            <button
              type="button"
              className="vm-btn-pill-light vm-btn-pill-outline-light"
              style={{ padding: '8px 16px' }}
              onClick={() => window.history.back()}
            >
              <ArrowLeft size={14} style={{ marginRight: '6px' }} />
              BACK
            </button>

            <div className="vm-tag-row">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.route}>
                  <button
                    type="button"
                    className="vm-pill-tag vm-pill-tag-light"
                    style={{
                      background:
                        idx === breadcrumbs.length - 1
                          ? 'var(--alabaster)'
                          : 'transparent',
                      color:
                        idx === breadcrumbs.length - 1
                          ? 'var(--maroon)'
                          : 'var(--alabaster)',
                      cursor: 'pointer',
                    }}
                    onClick={() => onNavigate(crumb.route)}
                  >
                    {crumb.label}
                  </button>
                  {idx < breadcrumbs.length - 1 && (
                    <span className="font-mono-meta">/</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        {statusMsg && <div className="vm-banner">{statusMsg}</div>}
        {errorMsg && (
          <div className="vm-banner vm-banner-inverted">ERROR // {errorMsg}</div>
        )}

        {/* ==================== PAGE: COMPACT ADMIN HUB (/admin) ==================== */}
        {pathname === '/admin' && (
          <section aria-label="Admin sections">
            <div className="vm-hub-grid">
              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/education')}
              >
                <div>
                  <span className="vm-section-kicker">01 // ACADEMICS</span>
                  <h2 className="vm-hub-card-title">EDUCATION</h2>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    B.Tech CSE (SRM AP) CGPA, Semester SGPA ledger, Inter (XII),
                    and School (X) records.
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>CGPA: {displayCgpa}</span>
                  <ArrowRight size={16} />
                </div>
              </button>

              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/certifications')}
              >
                <div>
                  <span className="vm-section-kicker">02 // CREDENTIALS</span>
                  <h2 className="vm-hub-card-title">CERTIFICATIONS</h2>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    Add certificates or digital badges, upload PDF/image files,
                    and manage credential links.
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>{overview?.certificates.length || 0} PUBLISHED</span>
                  <ArrowRight size={16} />
                </div>
              </button>

              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/projects')}
              >
                <div>
                  <span className="vm-section-kicker">03 // PORTFOLIO</span>
                  <h2 className="vm-hub-card-title">PROJECTS</h2>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    Add engineering builds, tech stacks, headline metrics, and
                    GitHub repository URLs.
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>{overview?.projects.length || 0} PROJECTS</span>
                  <ArrowRight size={16} />
                </div>
              </button>

              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/customizer')}
              >
                <div>
                  <span className="vm-section-kicker">04 // FRONTEND STUDIO</span>
                  <h2 className="vm-hub-card-title">APPEARANCE &amp; TEXT</h2>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    Theme presets, hex colors, fonts, hero headlines, marquee,
                    floating icon rail, and footer.
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>
                    {customDraft.primaryBg} / {customDraft.secondaryBg}
                  </span>
                  <ArrowRight size={16} />
                </div>
              </button>

              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/security')}
              >
                <div>
                  <span className="vm-section-kicker">05 // PROTECTION</span>
                  <h2 className="vm-hub-card-title">SECURITY &amp; MFA</h2>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    Authenticator TOTP 2FA setup, admin password rotation, and
                    session token refresh.
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>MFA: {overview?.mfaEnabled ? 'ENABLED' : 'DISABLED'}</span>
                  <ArrowRight size={16} />
                </div>
              </button>

              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/audit')}
              >
                <div>
                  <span className="vm-section-kicker">06 // COMPLIANCE</span>
                  <h2 className="vm-hub-card-title">AUDIT LOGS</h2>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    Verify tamper-evident SHA-256 hash chain integrity and export
                    audit trail JSON.
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>
                    CHAIN:{' '}
                    {overview?.auditChainStatus?.valid ? 'VERIFIED' : 'CHECK'}
                  </span>
                  <ArrowRight size={16} />
                </div>
              </button>

              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/resume')}
              >
                <div>
                  <span className="vm-section-kicker">07 // ON-DEMAND CV</span>
                  <h2 className="vm-hub-card-title">RESUME MAKER</h2>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    Generate monochrome blue-headed LaTeX &amp; printable PDF directly
                    from your database (keeps current + 1 previous copy).
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>
                    {resumeSnapshots.length > 0
                      ? `SAVED: ${resumeSnapshots[0].version_label}`
                      : 'READY TO GENERATE'}
                  </span>
                  <ArrowRight size={16} />
                </div>
              </button>

              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/version')}
              >
                <div>
                  <span className="vm-section-kicker">08 // PUBLIC DESIGN</span>
                  <h2 className="vm-hub-card-title">VERSION</h2>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    Switch your live main site between V1 (Classic Velvet) and
                    V2 (Studio Vault), preview both, or switch Admin UI.
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>LIVE: {liveVersion.toUpperCase()}</span>
                  <ArrowRight size={16} />
                </div>
              </button>
            </div>
          </section>
        )}

        {/* ==================== PAGE: EDUCATION HUB (/admin/education) ==================== */}
        {pathname === '/admin/education' && (
          <section aria-label="Education stages">
            <h2 className="vm-section-title" style={{ fontSize: 'clamp(28px, 4vw, 52px)', marginBottom: '22px' }}>
              EDUCATION
            </h2>
            <div className="vm-hub-grid">
              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/education/btech')}
              >
                <div>
                  <span className="vm-section-kicker">UNDERGRADUATE // 2024–2028</span>
                  <h3 className="vm-hub-card-title">B.TECH CSE (SRM AP)</h3>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    {overview?.profile.institution} — Current CGPA, semester
                    SGPA/CGPA ledger, availability, and career objective.
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>CGPA: {displayCgpa}</span>
                  <ArrowRight size={16} />
                </div>
              </button>

              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/education/inter')}
              >
                <div>
                  <span className="vm-section-kicker">CLASS XII // {interYear}</span>
                  <h3 className="vm-hub-card-title">INTER (XII)</h3>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    {interInstitution} · {interBoard} · {interStream}
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>SCORE: {interScore}</span>
                  <ArrowRight size={16} />
                </div>
              </button>

              <button
                type="button"
                className="vm-hub-card"
                onClick={() => onNavigate('/admin/education/school')}
              >
                <div>
                  <span className="vm-section-kicker">CLASS X // {schoolYear}</span>
                  <h3 className="vm-hub-card-title">SCHOOL (X)</h3>
                  <p style={{ margin: '10px 0 0 0', fontSize: '13px', opacity: 0.85 }}>
                    {schoolInstitution} · {schoolBoard}
                  </p>
                </div>
                <div className="vm-hub-card-foot">
                  <span>SCORE: {schoolScore}</span>
                  <ArrowRight size={16} />
                </div>
              </button>
            </div>
          </section>
        )}

        {/* ==================== PAGE: B.TECH CSE (/admin/education/btech) ==================== */}
        {pathname === '/admin/education/btech' && (
          <div className="vm-admin-grid">
            <form className="vm-admin-box-alabaster" onSubmit={handleProfileSave}>
              <span className="vm-section-kicker">
                B.TECH CSE // SRM UNIVERSITY AP — CGPA &amp; STANDING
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
                SAVE CHANGES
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
                  APPEND SEMESTER SGPA &amp; CGPA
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

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                  marginBottom: '12px',
                }}
              >
                <span className="vm-section-kicker" style={{ marginBottom: 0 }}>
                  RECORDED SEMESTER LEDGER
                </span>
                {(overview?.cgpaHistory.length || 0) > 1 && (
                  <button
                    type="button"
                    className="vm-btn-pill-light"
                    onClick={() => setReorderTarget('cgpa')}
                  >
                    RE-ORDER
                  </button>
                )}
              </div>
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
        )}

        {/* ==================== PAGE: INTER (XII) (/admin/education/inter) ==================== */}
        {pathname === '/admin/education/inter' && (
          <form
            className="vm-admin-box-alabaster"
            style={{ maxWidth: '680px' }}
            onSubmit={handleProfileSave}
          >
            <span className="vm-section-kicker">
              INTERMEDIATE / SENIOR SECONDARY (XII)
            </span>
            <div className="vm-field-group">
              <label htmlFor="inter-inst" className="vm-field-label">
                COLLEGE / INSTITUTION
              </label>
              <input
                id="inter-inst"
                type="text"
                required
                className="vm-input-light"
                value={interInstitution}
                onChange={(e) => setInterInstitution(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="inter-board" className="vm-field-label">
                BOARD / QUALIFICATION
              </label>
              <input
                id="inter-board"
                type="text"
                required
                className="vm-input-light"
                value={interBoard}
                onChange={(e) => setInterBoard(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="inter-stream" className="vm-field-label">
                STREAM
              </label>
              <input
                id="inter-stream"
                type="text"
                required
                className="vm-input-light"
                value={interStream}
                onChange={(e) => setInterStream(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="inter-score" className="vm-field-label">
                PERCENTAGE / GRADE
              </label>
              <input
                id="inter-score"
                type="text"
                required
                className="vm-input-light"
                value={interScore}
                onChange={(e) => setInterScore(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="inter-year" className="vm-field-label">
                PASSING YEAR
              </label>
              <input
                id="inter-year"
                type="text"
                required
                className="vm-input-light"
                value={interYear}
                onChange={(e) => setInterYear(e.target.value)}
              />
            </div>
            <button type="submit" className="vm-btn-pill-dark">
              SAVE CHANGES
            </button>
          </form>
        )}

        {/* ==================== PAGE: SCHOOL (X) (/admin/education/school) ==================== */}
        {pathname === '/admin/education/school' && (
          <form
            className="vm-admin-box-alabaster"
            style={{ maxWidth: '680px' }}
            onSubmit={handleProfileSave}
          >
            <span className="vm-section-kicker">SECONDARY SCHOOL (CLASS X)</span>
            <div className="vm-field-group">
              <label htmlFor="school-inst" className="vm-field-label">
                SCHOOL NAME
              </label>
              <input
                id="school-inst"
                type="text"
                required
                className="vm-input-light"
                value={schoolInstitution}
                onChange={(e) => setSchoolInstitution(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="school-board" className="vm-field-label">
                BOARD / QUALIFICATION
              </label>
              <input
                id="school-board"
                type="text"
                required
                className="vm-input-light"
                value={schoolBoard}
                onChange={(e) => setSchoolBoard(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="school-score" className="vm-field-label">
                PERCENTAGE / GRADE
              </label>
              <input
                id="school-score"
                type="text"
                required
                className="vm-input-light"
                value={schoolScore}
                onChange={(e) => setSchoolScore(e.target.value)}
              />
            </div>
            <div className="vm-field-group">
              <label htmlFor="school-year" className="vm-field-label">
                PASSING YEAR
              </label>
              <input
                id="school-year"
                type="text"
                required
                className="vm-input-light"
                value={schoolYear}
                onChange={(e) => setSchoolYear(e.target.value)}
              />
            </div>
            <button type="submit" className="vm-btn-pill-dark">
              SAVE CHANGES
            </button>
          </form>
        )}

        {/* ==================== PAGE: CERTIFICATIONS (/admin/certifications) ==================== */}
        {pathname === '/admin/certifications' && (
          <div className="vm-admin-grid">
            <form className="vm-admin-box-alabaster" onSubmit={handleAddCertificate}>
              <span className="vm-section-kicker">
                ADD CERTIFICATE OR BADGE + CREDENTIAL FILE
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
                  VERIFICATION URL (OPTIONAL)
                </label>
                <input
                  id="cert-cred-url"
                  type="text"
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
                <ClipboardFileZone
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  buttonClassName="vm-btn-pill-dark"
                  onFiles={(files) => setCertFile(files[0] || null)}
                  onError={(msg) => setErrorMsg(msg)}
                >
                  <input
                    ref={certFileInputRef}
                    id="cert-file"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="vm-input-light"
                    onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                  />
                  {certFile && (
                    <span className="font-mono-meta" style={{ fontSize: '11px' }}>
                      SELECTED: {certFile.name}
                    </span>
                  )}
                </ClipboardFileZone>
              </div>
              <div className="vm-field-group">
                <label htmlFor="cert-logo" className="vm-field-label">
                  CERTIFICATE PREVIEW / ISSUER LOGO IMAGE (PNG/JPG/WEBP, OPTIONAL, MAX 4 MB)
                </label>
                <ClipboardFileZone
                  accept=".png,.jpg,.jpeg,.webp"
                  buttonClassName="vm-btn-pill-dark"
                  onFiles={(files) => setCertLogo(files[0] || null)}
                  onError={(msg) => setErrorMsg(msg)}
                >
                  <input
                    ref={certLogoInputRef}
                    id="cert-logo"
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    className="vm-input-light"
                    onChange={(e) => setCertLogo(e.target.files?.[0] || null)}
                  />
                  {certLogo && (
                    <span className="font-mono-meta" style={{ fontSize: '11px' }}>
                      SELECTED: {certLogo.name}
                    </span>
                  )}
                </ClipboardFileZone>
              </div>
              <button
                type="submit"
                disabled={certSubmitting}
                className="vm-btn-pill-dark"
              >
                {certSubmitting
                  ? 'PUBLISHING…'
                  : 'PUBLISH CERTIFICATE / BADGE'}
              </button>
            </form>

            <div className="vm-admin-box-maroon">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                  marginBottom: '12px',
                }}
              >
                <span className="vm-section-kicker" style={{ marginBottom: 0 }}>
                  PUBLISHED CERTIFICATES &amp; BADGES ({overview?.certificates.length || 0})
                </span>
                {(overview?.certificates.length || 0) > 1 && (
                  <button
                    type="button"
                    className="vm-btn-pill-light"
                    onClick={() => setReorderTarget('certificates')}
                  >
                    RE-ORDER
                  </button>
                )}
              </div>
              {overview?.certificates.map((cert) => {
                const isEditing = editingCertId === cert.id;
                return (
                  <div key={cert.id} className="vm-admin-row-light">
                    {isEditing ? (
                      <form
                        className="vm-admin-edit-panel"
                        onSubmit={(e) => handleSaveCertificateEdit(e, cert.id)}
                      >
                        <span className="vm-section-kicker">
                          EDIT CERTIFICATE / BADGE (#{cert.id})
                        </span>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-cert-kind-${cert.id}`}
                            className="vm-field-label"
                          >
                            ARTIFACT TYPE
                          </label>
                          <select
                            id={`edit-cert-kind-${cert.id}`}
                            className="vm-input-dark"
                            value={editCertKind}
                            onChange={(e) =>
                              setEditCertKind(
                                e.target.value as 'certificate' | 'badge'
                              )
                            }
                          >
                            <option value="certificate">CERTIFICATE</option>
                            <option value="badge">DIGITAL BADGE</option>
                          </select>
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-cert-title-${cert.id}`}
                            className="vm-field-label"
                          >
                            TITLE
                          </label>
                          <input
                            id={`edit-cert-title-${cert.id}`}
                            type="text"
                            required
                            className="vm-input-dark"
                            value={editCertTitle}
                            onChange={(e) => setEditCertTitle(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-cert-issuer-${cert.id}`}
                            className="vm-field-label"
                          >
                            ISSUER
                          </label>
                          <input
                            id={`edit-cert-issuer-${cert.id}`}
                            type="text"
                            required
                            className="vm-input-dark"
                            value={editCertIssuer}
                            onChange={(e) => setEditCertIssuer(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-cert-date-${cert.id}`}
                            className="vm-field-label"
                          >
                            ISSUED DATE
                          </label>
                          <input
                            id={`edit-cert-date-${cert.id}`}
                            type="text"
                            required
                            className="vm-input-dark"
                            value={editCertDate}
                            onChange={(e) => setEditCertDate(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-cert-cred-id-${cert.id}`}
                            className="vm-field-label"
                          >
                            CREDENTIAL ID
                          </label>
                          <input
                            id={`edit-cert-cred-id-${cert.id}`}
                            type="text"
                            className="vm-input-dark"
                            value={editCertCredId}
                            onChange={(e) => setEditCertCredId(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-cert-cred-url-${cert.id}`}
                            className="vm-field-label"
                          >
                            VERIFICATION URL (OPTIONAL)
                          </label>
                          <input
                            id={`edit-cert-cred-url-${cert.id}`}
                            type="text"
                            placeholder="https://..."
                            className="vm-input-dark"
                            value={editCertCredUrl}
                            onChange={(e) => setEditCertCredUrl(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-cert-skills-${cert.id}`}
                            className="vm-field-label"
                          >
                            SKILLS COVERED (COMMA SEPARATED)
                          </label>
                          <input
                            id={`edit-cert-skills-${cert.id}`}
                            type="text"
                            className="vm-input-dark"
                            value={editCertSkills}
                            onChange={(e) => setEditCertSkills(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-cert-desc-${cert.id}`}
                            className="vm-field-label"
                          >
                            DESCRIPTION
                          </label>
                          <textarea
                            id={`edit-cert-desc-${cert.id}`}
                            rows={3}
                            className="vm-input-dark"
                            value={editCertDesc}
                            onChange={(e) => setEditCertDesc(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-cert-file-${cert.id}`}
                            className="vm-field-label"
                          >
                            {cert.file_name
                              ? 'REPLACE CERTIFICATE PDF OR IMAGE (OPTIONAL, MAX 4 MB)'
                              : 'ATTACH CERTIFICATE PDF OR IMAGE (OPTIONAL, MAX 4 MB)'}
                          </label>
                          <div
                            className="font-mono-meta"
                            style={{ fontSize: '11px', marginBottom: '8px' }}
                          >
                            {cert.file_name ? (
                              <>
                                CURRENT FILE:{' '}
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
                              </>
                            ) : (
                              'CURRENT FILE: NONE UPLOADED YET'
                            )}
                          </div>
                          <ClipboardFileZone
                            accept=".pdf,.png,.jpg,.jpeg,.webp"
                            buttonClassName="vm-btn-pill-light"
                            onFiles={(files) => {
                              const picked = files[0] || null;
                              setEditCertFile(picked);
                              if (picked) setEditCertRemoveFile(false);
                            }}
                            onError={(msg) => setErrorMsg(msg)}
                          >
                            <input
                              ref={editCertFileInputRef}
                              id={`edit-cert-file-${cert.id}`}
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.webp"
                              className="vm-input-dark"
                              onChange={(e) => {
                                const picked = e.target.files?.[0] || null;
                                setEditCertFile(picked);
                                if (picked) {
                                  setEditCertRemoveFile(false);
                                }
                              }}
                            />
                            {editCertFile && (
                              <span className="font-mono-meta" style={{ fontSize: '11px' }}>
                                SELECTED: {editCertFile.name}
                              </span>
                            )}
                          </ClipboardFileZone>
                          {cert.file_name && !editCertFile && (
                            <label className="vm-checkbox-inline">
                              <input
                                type="checkbox"
                                checked={editCertRemoveFile}
                                onChange={(e) =>
                                  setEditCertRemoveFile(e.target.checked)
                                }
                              />
                              REMOVE CURRENT ATTACHMENT ON SAVE
                            </label>
                          )}
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-cert-logo-${cert.id}`}
                            className="vm-field-label"
                          >
                            {cert.logo_name
                              ? 'REPLACE COURSE / ISSUER LOGO (PNG/JPG/WEBP, MAX 4 MB)'
                              : 'ATTACH SMALL COURSE / ISSUER LOGO (PNG/JPG/WEBP, MAX 4 MB)'}
                          </label>
                          <div
                            className="font-mono-meta"
                            style={{ fontSize: '11px', marginBottom: '8px' }}
                          >
                            {cert.logo_name ? (
                              <>
                                CURRENT LOGO:{' '}
                                <a
                                  href={`/media/logos/${encodeURIComponent(
                                    cert.logo_name
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="vm-pill-tag vm-pill-tag-light-action"
                                >
                                  INSPECT LOGO ↗
                                </a>
                              </>
                            ) : (
                              'CURRENT LOGO: NONE UPLOADED YET'
                            )}
                          </div>
                          <ClipboardFileZone
                            accept=".png,.jpg,.jpeg,.webp"
                            buttonClassName="vm-btn-pill-light"
                            onFiles={(files) => {
                              const picked = files[0] || null;
                              setEditCertLogo(picked);
                              if (picked) setEditCertRemoveLogo(false);
                            }}
                            onError={(msg) => setErrorMsg(msg)}
                          >
                            <input
                              ref={editCertLogoInputRef}
                              id={`edit-cert-logo-${cert.id}`}
                              type="file"
                              accept=".png,.jpg,.jpeg,.webp"
                              className="vm-input-dark"
                              onChange={(e) => {
                                const picked = e.target.files?.[0] || null;
                                setEditCertLogo(picked);
                                if (picked) {
                                  setEditCertRemoveLogo(false);
                                }
                              }}
                            />
                            {editCertLogo && (
                              <span className="font-mono-meta" style={{ fontSize: '11px' }}>
                                SELECTED: {editCertLogo.name}
                              </span>
                            )}
                          </ClipboardFileZone>
                          {cert.logo_name && !editCertLogo && (
                            <label className="vm-checkbox-inline">
                              <input
                                type="checkbox"
                                checked={editCertRemoveLogo}
                                onChange={(e) =>
                                  setEditCertRemoveLogo(e.target.checked)
                                }
                              />
                              REMOVE CURRENT LOGO ON SAVE
                            </label>
                          )}
                        </div>
                        <div className="vm-admin-row-actions">
                          <button
                            type="submit"
                            disabled={editCertSubmitting}
                            className="vm-btn-pill-light"
                          >
                            {editCertSubmitting ? 'SAVING…' : 'SAVE CHANGES'}
                          </button>
                          <button
                            type="button"
                            disabled={editCertSubmitting}
                            className="vm-btn-pill-light vm-btn-pill-outline-light"
                            onClick={cancelEditCertificate}
                          >
                            CANCEL
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div>
                          <div
                            className="font-mono-meta"
                            style={{ fontSize: '11px', opacity: 0.75 }}
                          >
                            {cert.kind} · {cert.issuer} · {cert.issued_date}
                          </div>
                          <strong>{cert.title}</strong>
                          {cert.credential_id && (
                            <div
                              className="font-mono-meta"
                              style={{ fontSize: '11px', marginTop: '4px' }}
                            >
                              ID: {cert.credential_id}
                            </div>
                          )}
                          {(cert.file_name || cert.logo_name) && (
                            <div style={{ marginTop: '8px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                              {cert.file_name && (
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
                              )}
                              {cert.logo_name && (
                                <a
                                  href={`/media/logos/${encodeURIComponent(
                                    cert.logo_name
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="vm-pill-tag vm-pill-tag-light"
                                >
                                  LOGO ↗
                                </a>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="vm-admin-row-actions">
                          <button
                            type="button"
                            className="vm-btn-pill-light"
                            onClick={() => startEditCertificate(cert)}
                          >
                            EDIT
                          </button>
                          <button
                            type="button"
                            className="vm-btn-pill-light vm-btn-pill-outline-light"
                            onClick={() => handleDeleteCertificate(cert.id)}
                          >
                            DELETE
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== PAGE: PROJECTS (/admin/projects) ==================== */}
        {pathname === '/admin/projects' && (
          <div className="vm-admin-grid">
            <form className="vm-admin-box-alabaster" onSubmit={handleAddProject}>
              <span className="vm-section-kicker">ADD PROJECT ENTRY</span>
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
                  type="text"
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
              <div className="vm-field-group">
                <label htmlFor="proj-image" className="vm-field-label">
                  PROJECT IMAGE / SCREENSHOT OR LOGO (PNG/JPG/WEBP, MAX 4 MB)
                </label>
                <ClipboardFileZone
                  accept=".png,.jpg,.jpeg,.webp"
                  buttonClassName="vm-btn-pill-dark"
                  onFiles={(files) => setProjImage(files[0] || null)}
                  onError={(msg) => setErrorMsg(msg)}
                >
                  <input
                    ref={projImageInputRef}
                    id="proj-image"
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp"
                    className="vm-input-light"
                    onChange={(e) => setProjImage(e.target.files?.[0] || null)}
                  />
                  {projImage && (
                    <span className="font-mono-meta" style={{ fontSize: '11px' }}>
                      SELECTED: {projImage.name}
                    </span>
                  )}
                </ClipboardFileZone>
              </div>
              <button
                type="submit"
                disabled={projSubmitting}
                className="vm-btn-pill-dark"
              >
                {projSubmitting ? 'ADDING…' : 'ADD PROJECT'}
              </button>
            </form>

            <div className="vm-admin-box-maroon">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                  marginBottom: '12px',
                }}
              >
                <span className="vm-section-kicker" style={{ marginBottom: 0 }}>
                  EXISTING PROJECTS ({overview?.projects.length || 0})
                </span>
                {(overview?.projects.length || 0) > 1 && (
                  <button
                    type="button"
                    className="vm-btn-pill-light"
                    onClick={() => setReorderTarget('projects')}
                  >
                    RE-ORDER
                  </button>
                )}
              </div>
              {overview?.projects.map((p) => {
                const isEditingProj = editingProjId === p.id;
                return (
                  <div key={p.id} className="vm-admin-row-light">
                    {isEditingProj ? (
                      <form
                        className="vm-admin-edit-panel"
                        onSubmit={(e) => handleSaveProjectEdit(e, p.id)}
                      >
                        <span className="vm-section-kicker">
                          EDIT PROJECT (#{p.id})
                        </span>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-proj-title-${p.id}`}
                            className="vm-field-label"
                          >
                            PROJECT TITLE
                          </label>
                          <input
                            id={`edit-proj-title-${p.id}`}
                            type="text"
                            required
                            className="vm-input-dark"
                            value={editProjTitle}
                            onChange={(e) => setEditProjTitle(e.target.value)}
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
                            <label
                              htmlFor={`edit-proj-period-${p.id}`}
                              className="vm-field-label"
                            >
                              PERIOD
                            </label>
                            <input
                              id={`edit-proj-period-${p.id}`}
                              type="text"
                              required
                              className="vm-input-dark"
                              value={editProjPeriod}
                              onChange={(e) => setEditProjPeriod(e.target.value)}
                            />
                          </div>
                          <div className="vm-field-group">
                            <label
                              htmlFor={`edit-proj-cat-${p.id}`}
                              className="vm-field-label"
                            >
                              CATEGORY
                            </label>
                            <input
                              id={`edit-proj-cat-${p.id}`}
                              type="text"
                              required
                              className="vm-input-dark"
                              value={editProjCategory}
                              onChange={(e) => setEditProjCategory(e.target.value)}
                            />
                          </div>
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-proj-metric-${p.id}`}
                            className="vm-field-label"
                          >
                            HEADLINE METRIC / TAG
                          </label>
                          <input
                            id={`edit-proj-metric-${p.id}`}
                            type="text"
                            required
                            className="vm-input-dark"
                            value={editProjMetric}
                            onChange={(e) => setEditProjMetric(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-proj-stack-${p.id}`}
                            className="vm-field-label"
                          >
                            TECH STACK (COMMA SEPARATED)
                          </label>
                          <input
                            id={`edit-proj-stack-${p.id}`}
                            type="text"
                            required
                            className="vm-input-dark"
                            value={editProjStack}
                            onChange={(e) => setEditProjStack(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-proj-url-${p.id}`}
                            className="vm-field-label"
                          >
                            PROJECT / REPO URL (OPTIONAL)
                          </label>
                          <input
                            id={`edit-proj-url-${p.id}`}
                            type="text"
                            placeholder="https://..."
                            className="vm-input-dark"
                            value={editProjRepoUrl}
                            onChange={(e) => setEditProjRepoUrl(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-proj-sum-${p.id}`}
                            className="vm-field-label"
                          >
                            SUMMARY
                          </label>
                          <textarea
                            id={`edit-proj-sum-${p.id}`}
                            rows={3}
                            required
                            className="vm-input-dark"
                            value={editProjSummary}
                            onChange={(e) => setEditProjSummary(e.target.value)}
                          />
                        </div>
                        <div className="vm-field-group">
                          <label
                            htmlFor={`edit-proj-image-${p.id}`}
                            className="vm-field-label"
                          >
                            {p.image_name
                              ? 'REPLACE PROJECT IMAGE / SCREENSHOT (MAX 4 MB)'
                              : 'ATTACH PROJECT IMAGE / SCREENSHOT (MAX 4 MB)'}
                          </label>
                          <div
                            className="font-mono-meta"
                            style={{ fontSize: '11px', marginBottom: '8px' }}
                          >
                            {p.image_name ? (
                              <>
                                CURRENT IMAGE:{' '}
                                <a
                                  href={`/media/projects/${encodeURIComponent(
                                    p.image_name
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="vm-pill-tag vm-pill-tag-light-action"
                                >
                                  INSPECT IMAGE ↗
                                </a>
                              </>
                            ) : (
                              'CURRENT IMAGE: NONE UPLOADED YET'
                            )}
                          </div>
                          <ClipboardFileZone
                            accept=".png,.jpg,.jpeg,.webp"
                            buttonClassName="vm-btn-pill-light"
                            onFiles={(files) => {
                              const picked = files[0] || null;
                              setEditProjImage(picked);
                              if (picked) setEditProjRemoveImage(false);
                            }}
                            onError={(msg) => setErrorMsg(msg)}
                          >
                            <input
                              ref={editProjImageInputRef}
                              id={`edit-proj-image-${p.id}`}
                              type="file"
                              accept=".png,.jpg,.jpeg,.webp"
                              className="vm-input-dark"
                              onChange={(e) => {
                                const picked = e.target.files?.[0] || null;
                                setEditProjImage(picked);
                                if (picked) setEditProjRemoveImage(false);
                              }}
                            />
                            {editProjImage && (
                              <span className="font-mono-meta" style={{ fontSize: '11px' }}>
                                SELECTED: {editProjImage.name}
                              </span>
                            )}
                          </ClipboardFileZone>
                          {p.image_name && !editProjImage && (
                            <label className="vm-checkbox-inline">
                              <input
                                type="checkbox"
                                checked={editProjRemoveImage}
                                onChange={(e) =>
                                  setEditProjRemoveImage(e.target.checked)
                                }
                              />
                              REMOVE CURRENT IMAGE ON SAVE
                            </label>
                          )}
                        </div>
                        <div className="vm-admin-row-actions">
                          <button
                            type="submit"
                            disabled={editProjSubmitting}
                            className="vm-btn-pill-light"
                          >
                            {editProjSubmitting ? 'SAVING…' : 'SAVE CHANGES'}
                          </button>
                          <button
                            type="button"
                            disabled={editProjSubmitting}
                            className="vm-btn-pill-light vm-btn-pill-outline-light"
                            onClick={cancelEditProject}
                          >
                            CANCEL
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div>
                          <div
                            className="font-mono-meta"
                            style={{ fontSize: '11px', opacity: 0.75 }}
                          >
                            {p.category} · {p.period}
                          </div>
                          <strong>{p.title}</strong>
                          {p.image_name && (
                            <div style={{ marginTop: '8px' }}>
                              <a
                                href={`/media/projects/${encodeURIComponent(
                                  p.image_name
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="vm-pill-tag vm-pill-tag-light-action"
                              >
                                INSPECT IMAGE ↗
                              </a>
                            </div>
                          )}
                        </div>
                        <div className="vm-admin-row-actions">
                          <button
                            type="button"
                            className="vm-btn-pill-light"
                            onClick={() => startEditProject(p)}
                          >
                            EDIT
                          </button>
                          <button
                            type="button"
                            className="vm-btn-pill-light vm-btn-pill-outline-light"
                            onClick={() => handleDeleteProject(p.id)}
                          >
                            DELETE
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== PAGE: CUSTOMIZER (/admin/customizer) ==================== */}
        {pathname === '/admin/customizer' && (
          <FrontendCustomizerStudio
            draft={customDraft}
            savedCustomization={savedCustomization}
            previewPortfolioData={
              overview
                ? {
                    profile: overview.profile,
                    cgpaHistory: overview.cgpaHistory,
                    certificates: overview.certificates,
                    projects: overview.projects,
                    customization: customDraft,
                    publicResume: null,
                  }
                : undefined
            }
            onChangeDraft={handleDraftCustomizationChange}
            onSave={handleSaveCustomization}
            onResetAll={handleResetCustomization}
            onUploadSiteAsset={handleUploadSiteAsset}
            saving={savingCustom}
            initialQuery={initialCustomQuery}
          />
        )}

        {/* ==================== PAGE: SECURITY & MFA (/admin/security) ==================== */}
        {pathname === '/admin/security' && (
          <div className="vm-admin-grid">
            <form className="vm-admin-box-alabaster" onSubmit={handleChangePassword}>
              <span className="vm-section-kicker">ROTATE ADMIN PASSWORD</span>
              <div className="vm-field-group">
                <label htmlFor="curr-pass" className="vm-field-label">
                  CURRENT PASSWORD
                </label>
                <PasswordInput
                  id="curr-pass"
                  required
                  toggleColor="var(--maroon)"
                  className="vm-input-light"
                  value={currPass}
                  onChange={(e) => setCurrPass(e.target.value)}
                />
              </div>
              <div className="vm-field-group">
                <label htmlFor="next-pass" className="vm-field-label">
                  NEW PASSWORD (12+ CHARS, UPPER, LOWER, DIGIT, SYMBOL)
                </label>
                <PasswordInput
                  id="next-pass"
                  required
                  minLength={12}
                  toggleColor="var(--maroon)"
                  className="vm-input-light"
                  value={nextPass}
                  onChange={(e) => setNextPass(e.target.value)}
                />
              </div>
              <button type="submit" className="vm-btn-pill-dark">
                ROTATE PASSWORD
              </button>
            </form>

            <div className="vm-admin-box-maroon">
              <span className="vm-section-kicker">
                TWO-FACTOR AUTHENTICATION (TOTP MFA) &amp; SESSION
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
                    <PasswordInput
                      id="mfa-dis-pass"
                      required
                      toggleColor="var(--alabaster)"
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
          </div>
        )}

        {/* ==================== PAGE: AUDIT LOGS (/admin/audit) ==================== */}
        {pathname === '/admin/audit' && (
          <div className="vm-admin-box-maroon">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
                marginBottom: '18px',
                paddingBottom: '16px',
                borderBottom: '2px solid var(--alabaster)',
              }}
            >
              <div>
                <span className="vm-section-kicker" style={{ marginBottom: '2px' }}>
                  TAMPER-EVIDENT SECURITY AUDIT LOG
                </span>
                {overview?.auditChainStatus && (
                  <div className="font-mono-meta" style={{ fontSize: '12px', opacity: 0.9 }}>
                    HASH CHAIN:{' '}
                    {overview.auditChainStatus.valid ? 'VERIFIED' : 'ALERT'} (
                    {overview.auditChainStatus.checkedEntries} CHAINED ENTRIES)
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
        )}

        {/* ==================== PAGE: RESUME MAKER (/admin/resume) ==================== */}
        {pathname === '/admin/resume' && (
          <div className="vm-admin-box-alabaster vm-resume-maker-page">
            <div
              className="vm-resume-toolbar"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                flexWrap: 'wrap',
                marginBottom: '20px',
                paddingBottom: '16px',
                borderBottom: '2px solid var(--maroon)',
              }}
            >
              <div>
                <span className="vm-section-kicker" style={{ marginBottom: '2px' }}>
                  07 // ON-DEMAND MONOCHROME LATEX RESUME MAKER
                </span>
                <div className="font-mono-meta" style={{ fontSize: '12px', opacity: 0.85 }}>
                  PULLS LIVE DB PROFILE, EDUCATION, PROJECTS, SKILLS &amp; CREDENTIALS ONLY WHEN PRESSED · STORES MAX 2 VERSIONS
                </div>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="vm-btn-pill-dark"
                  disabled={resumeGenerating}
                  onClick={handleGenerateResume}
                >
                  {resumeGenerating ? 'GENERATING LATEX…' : 'GENERATE FRESH RESUME'}
                </button>
              </div>
            </div>

            {resumeSnapshots.length === 0 ? (
              <div style={{ padding: '24px 0' }}>
                <p style={{ margin: '0 0 12px 0' }}>
                  No stored resume snapshot yet. Press{' '}
                  <strong>GENERATE FRESH RESUME</strong> whenever your projects,
                  CGPA, or certifications are ready to export into monochrome LaTeX
                  with blue section headings.
                </p>
              </div>
            ) : (
              (() => {
                const activeSnap =
                  resumeSnapshots[selectedResumeIdx] || resumeSnapshots[0];
                const profile = overview?.profile;
                const isPublished = Boolean(activeSnap.is_public);
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    <div
                      className="vm-resume-toolbar"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {resumeSnapshots.map((snap, idx) => (
                          <button
                            key={snap.id}
                            type="button"
                            className={
                              idx === selectedResumeIdx
                                ? 'vm-btn-pill-dark'
                                : 'vm-btn-pill-dark vm-btn-pill-outline-dark'
                            }
                            onClick={() => setSelectedResumeIdx(idx)}
                          >
                            {idx === 0 ? 'CURRENT' : 'PREVIOUS'} // {snap.version_label} ({snap.created_date_label})
                            {snap.is_public ? ' · LIVE PUBLIC' : ''}
                          </button>
                        ))}
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={
                            isPublished
                              ? 'vm-btn-pill-dark'
                              : 'vm-btn-pill-dark vm-btn-pill-outline-dark'
                          }
                          disabled={resumePublishingId === activeSnap.id}
                          onClick={() => handleTogglePublishResume(activeSnap)}
                        >
                          {resumePublishingId === activeSnap.id
                            ? 'UPDATING PUBLIC LINK…'
                            : isPublished
                              ? 'PUBLIC ON /resume (UNPUBLISH)'
                              : 'PUBLISH TO /resume'}
                        </button>
                        {isPublished && (
                          <>
                            <button
                              type="button"
                              className="vm-btn-pill-dark vm-btn-pill-outline-dark"
                              onClick={() => onNavigate('/resume')}
                            >
                              OPEN /resume ↗
                            </button>
                            <a
                              href="/resume.tex"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="vm-btn-pill-dark vm-btn-pill-outline-dark"
                            >
                              RAW /resume.tex ↗
                            </a>
                          </>
                        )}
                        <button
                          type="button"
                          className="vm-btn-pill-dark"
                          onClick={() => downloadResumeTex(activeSnap)}
                        >
                          DOWNLOAD .TEX
                        </button>
                        <button
                          type="button"
                          className="vm-btn-pill-dark vm-btn-pill-outline-dark"
                          onClick={() => copyResumeTex(activeSnap)}
                        >
                          COPY LATEX
                        </button>
                        <button
                          type="button"
                          className="vm-btn-pill-dark vm-btn-pill-outline-dark"
                          onClick={() => window.print()}
                        >
                          PRINT / SAVE PDF
                        </button>
                      </div>
                    </div>

                    {/* Monochrome with Royal Blue Headings ATS Sheet Preview (matches LaTeX & Print CSS) */}
                    {profile && (
                      <ResumeSheetPreview
                        profile={profile}
                        customization={customDraft}
                        projects={overview?.projects || []}
                        certificates={overview?.certificates || []}
                        createdDateLabel={activeSnap.created_date_label}
                      />
                    )}

                    <div className="vm-resume-toolbar">
                      <span className="vm-field-label" style={{ marginBottom: '6px' }}>
                        GENERATED LATEX SOURCE ({activeSnap.version_label} · CREATED{' '}
                        {activeSnap.created_date_label})
                      </span>
                      <textarea
                        readOnly
                        rows={14}
                        className="vm-input-light vm-resume-tex-box"
                        value={activeSnap.latex_source}
                      />
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* ==================== PAGE: PORTFOLIO VERSION (/admin/version) ==================== */}
        {pathname === '/admin/version' && (
          <div className="vm-admin-box-alabaster">
            <span className="vm-section-kicker vm-section-kicker-dark">
              08 // PUBLIC PORTFOLIO VERSION
            </span>
            <h2 className="vm-admin-box-title" style={{ marginBottom: '12px' }}>
              ACTIVE PORTFOLIO DESIGN
            </h2>
            <p className="font-mono-meta" style={{ opacity: 0.78, marginBottom: '22px' }}>
              Both V1 and V2 read from the exact same Neon database (profile, projects,
              academics, credentials, resume). Switching here changes what visitors see on{' '}
              <code>/</code>.
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '16px',
                marginBottom: '24px',
              }}
            >
              <div
                style={{
                  border: '2px solid var(--maroon)',
                  padding: '20px',
                  background:
                    liveVersion === 'v1' ? 'var(--maroon)' : 'transparent',
                  color:
                    liveVersion === 'v1' ? 'var(--alabaster)' : 'var(--maroon)',
                }}
              >
                <div className="font-mono-meta" style={{ fontSize: '11px', opacity: 0.8 }}>
                  CLASSIC DESIGN
                </div>
                <h3 style={{ margin: '6px 0 8px', fontSize: '20px' }}>
                  V1 — VELVET MAROON
                </h3>
                <p style={{ margin: '0 0 16px', fontSize: '13px', opacity: 0.88 }}>
                  Your original editorial Velvet Maroon portfolio with Kartavatar,
                  marquee bands, and single-page scroll flow.
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={versionSaving || liveVersion === 'v1'}
                    className={
                      liveVersion === 'v1' ? 'vm-btn-pill-light' : 'vm-btn-pill-dark'
                    }
                    onClick={() => void handleSaveVersion('v1')}
                  >
                    {liveVersion === 'v1' ? 'ACTIVE LIVE' : 'ACTIVATE V1'}
                  </button>
                  <a
                    href="/?preview=v1"
                    target="_blank"
                    rel="noreferrer"
                    className={
                      liveVersion === 'v1'
                        ? 'vm-btn-pill-light vm-btn-pill-outline-light'
                        : 'vm-btn-pill-dark'
                    }
                  >
                    PREVIEW V1
                  </a>
                </div>
              </div>

              <div
                style={{
                  border: '2px solid var(--maroon)',
                  padding: '20px',
                  background:
                    liveVersion === 'v2' ? 'var(--maroon)' : 'transparent',
                  color:
                    liveVersion === 'v2' ? 'var(--alabaster)' : 'var(--maroon)',
                }}
              >
                <div className="font-mono-meta" style={{ fontSize: '11px', opacity: 0.8 }}>
                  NEW INTERACTIVE DESIGN
                </div>
                <h3 style={{ margin: '6px 0 8px', fontSize: '20px' }}>
                  V2 — STUDIO VAULT
                </h3>
                <p style={{ margin: '0 0 16px', fontSize: '13px', opacity: 0.88 }}>
                  3D turntable cards, background physics spheres, Oni boss battle,
                  and dedicated /projects, /academics, /credentials, /skills pages.
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={versionSaving || liveVersion === 'v2'}
                    className={
                      liveVersion === 'v2' ? 'vm-btn-pill-light' : 'vm-btn-pill-dark'
                    }
                    onClick={() => void handleSaveVersion('v2')}
                  >
                    {liveVersion === 'v2' ? 'ACTIVE LIVE' : 'ACTIVATE V2'}
                  </button>
                  <a
                    href="/?preview=v2"
                    target="_blank"
                    rel="noreferrer"
                    className={
                      liveVersion === 'v2'
                        ? 'vm-btn-pill-light vm-btn-pill-outline-light'
                        : 'vm-btn-pill-dark'
                    }
                  >
                    PREVIEW V2
                  </a>
                </div>
              </div>

              <div
                style={{
                  border: '2px solid var(--maroon)',
                  padding: '20px',
                  background:
                    liveVersion === 'v3' ? 'var(--maroon)' : 'transparent',
                  color:
                    liveVersion === 'v3' ? 'var(--alabaster)' : 'var(--maroon)',
                }}
              >
                <div className="font-mono-meta" style={{ fontSize: '11px', opacity: 0.8 }}>
                  GAMIFIED 3D WORLD
                </div>
                <h3 style={{ margin: '6px 0 8px', fontSize: '20px' }}>
                  V3 — SKIES (V3.4.1)
                </h3>
                <p style={{ margin: '0 0 16px', fontSize: '13px', opacity: 0.88 }}>
                  Cozy Six-Islands jetpack diorama with physics flight, Kraken rescue,
                  wildlife, and world-space V2 banner UI.
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={versionSaving || liveVersion === 'v3'}
                    className={
                      liveVersion === 'v3' ? 'vm-btn-pill-light' : 'vm-btn-pill-dark'
                    }
                    onClick={() => void handleSaveVersion('v3')}
                  >
                    {liveVersion === 'v3' ? 'ACTIVE LIVE' : 'ACTIVATE V3'}
                  </button>
                  <a
                    href="/skies"
                    target="_blank"
                    rel="noreferrer"
                    className={
                      liveVersion === 'v3'
                        ? 'vm-btn-pill-light vm-btn-pill-outline-light'
                        : 'vm-btn-pill-dark'
                    }
                  >
                    OPEN /SKIES
                  </a>
                  <a
                    href="/?preview=v3"
                    target="_blank"
                    rel="noreferrer"
                    className={
                      liveVersion === 'v3'
                        ? 'vm-btn-pill-light vm-btn-pill-outline-light'
                        : 'vm-btn-pill-dark'
                    }
                  >
                    PREVIEW V3
                  </a>
                </div>
              </div>
            </div>

            {onSwitchAdminUi && (
              <div
                style={{
                  paddingTop: '16px',
                  borderTop: '1px solid var(--maroon-20)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <span className="font-mono-meta" style={{ fontSize: '12px' }}>
                  Want to customize V2&apos;s turntable, spheres, weather, or theme presets?
                </span>
                <button
                  type="button"
                  className="vm-btn-pill-dark"
                  onClick={() => onSwitchAdminUi('v2')}
                >
                  SWITCH TO V2 ADMIN UI →
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <ReorderModal
        open={reorderTarget !== null}
        title={
          reorderTarget === 'certificates'
            ? 'RE-ORDER CERTIFICATIONS & BADGES'
            : reorderTarget === 'projects'
              ? 'RE-ORDER PROJECTS'
              : 'RE-ORDER SEMESTER CGPA LEDGER'
        }
        items={(() => {
          let list: ReorderableItem[] = [];
          if (reorderTarget === 'certificates') {
            list = (overview?.certificates || []).map((c) => ({
              id: c.id,
              title: c.title,
              subtitle: `${c.kind} · ${c.issuer} · ${c.issued_date}`,
            }));
          } else if (reorderTarget === 'projects') {
            list = (overview?.projects || []).map((p) => ({
              id: p.id,
              title: p.title,
              subtitle: `${p.category} · ${p.period}`,
            }));
          } else if (reorderTarget === 'cgpa') {
            list = (overview?.cgpaHistory || []).map((g) => ({
              id: g.id,
              title: g.semester_label,
              subtitle: `SGPA ${g.sgpa.toFixed(2)} · CGPA ${g.cgpa.toFixed(2)}`,
            }));
          }
          return list;
        })()}
        saving={reorderSaving}
        onClose={() => setReorderTarget(null)}
        onSaveOrder={handleSaveReorder}
      />
    </main>
  );
};
