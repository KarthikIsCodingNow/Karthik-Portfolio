import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, Download, ExternalLink, Printer } from 'lucide-react';
import { PublicPortfolioData } from '../types/portfolio';
import { ResumeSheetPreview } from '../components/ResumeSheetPreview';

interface ResumePageProps {
  data: PublicPortfolioData | null;
  error: string | null;
  autoPrint?: boolean;
  onNavigate: (path: string) => void;
}

/**
 * Clean, A4 print-to-PDF ready public resume view (`/resume`) paired with `/resume.tex`.
 */
export const ResumePage: React.FC<ResumePageProps> = ({
  data,
  error,
  autoPrint = false,
  onNavigate,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const autoPrintedRef = useRef(false);

  const snapshot = data?.publicResume || null;

  useEffect(() => {
    if (!autoPrint || autoPrintedRef.current || !snapshot) return;
    autoPrintedRef.current = true;
    const timer = window.setTimeout(() => {
      window.print();
    }, 280);
    return () => window.clearTimeout(timer);
  }, [autoPrint, snapshot]);

  const handleCopyShareUrl = async () => {
    try {
      const shareUrl = `${window.location.origin}/resume`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard API may be blocked in insecure contexts
    }
  };

  if (error) {
    return (
      <main className="vm-public-resume-page">
        <div className="vm-container" style={{ maxWidth: '880px' }}>
          <div className="vm-resume-status-card">
            <h1 className="vm-resume-status-title">UNABLE TO LOAD RESUME</h1>
            <p>{error}</p>
            <button
              type="button"
              className="vm-btn-pill-dark"
              onClick={() => onNavigate('/')}
            >
              <ArrowLeft size={14} style={{ marginRight: '6px' }} />
              BACK TO PORTFOLIO
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="vm-public-resume-page">
        <div className="vm-container" style={{ maxWidth: '880px' }}>
          <div className="vm-resume-status-card">
            <p className="font-mono-meta" style={{ margin: 0 }}>
              LOADING RESUME…
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="vm-public-resume-page">
      <div className="vm-container" style={{ maxWidth: '900px' }}>
        <div className="vm-public-resume-bar vm-resume-toolbar">
          <button
            type="button"
            className="vm-btn-pill-dark vm-btn-pill-outline-dark"
            onClick={() => onNavigate('/')}
          >
            <ArrowLeft size={14} style={{ marginRight: '6px' }} />
            PORTFOLIO
          </button>

          {snapshot && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              <button
                type="button"
                className="vm-btn-pill-dark"
                onClick={() => window.print()}
              >
                <Printer size={14} style={{ marginRight: '6px' }} />
                PRINT / SAVE A4 PDF
              </button>
              <a
                href="/resume.tex"
                download={`karthikeya-ganugula-resume-${snapshot.version_label}.tex`}
                className="vm-btn-pill-dark vm-btn-pill-outline-dark"
              >
                <Download size={14} style={{ marginRight: '6px' }} />
                DOWNLOAD .TEX
              </a>
              <a
                href="/resume.tex"
                target="_blank"
                rel="noopener noreferrer"
                className="vm-btn-pill-dark vm-btn-pill-outline-dark"
              >
                <ExternalLink size={14} style={{ marginRight: '6px' }} />
                RAW /resume.tex
              </a>
              <button
                type="button"
                className="vm-btn-pill-dark vm-btn-pill-outline-dark"
                onClick={handleCopyShareUrl}
              >
                {copiedLink ? (
                  <>
                    <Check size={14} style={{ marginRight: '6px' }} />
                    COPIED LINK
                  </>
                ) : (
                  <>
                    <Copy size={14} style={{ marginRight: '6px' }} />
                    SHARE /resume
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {!snapshot ? (
          <div className="vm-resume-status-card">
            <span className="vm-section-kicker">PUBLIC RESUME</span>
            <h1 className="vm-resume-status-title">NOT YET PUBLISHED</h1>
            <p style={{ margin: '0 0 18px 0' }}>
              No public resume snapshot has been published from the Admin Vault yet.
              If you are the site owner, open Admin &rsaquo; Resume Maker and click{' '}
              <strong>PUBLISH TO /resume</strong>.
            </p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="vm-btn-pill-dark"
                onClick={() => onNavigate('/')}
              >
                BACK TO PORTFOLIO
              </button>
              <button
                type="button"
                className="vm-btn-pill-dark vm-btn-pill-outline-dark"
                onClick={() => onNavigate('/admin/resume')}
              >
                OPEN RESUME MAKER
              </button>
            </div>
          </div>
        ) : (
          <ResumeSheetPreview
            profile={data.profile}
            customization={data.customization}
            projects={data.projects}
            certificates={data.certificates}
            createdDateLabel={snapshot.created_date_label}
          />
        )}
      </div>
    </main>
  );
};
