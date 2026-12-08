import React from 'react';
import { Eye, EyeOff, RotateCcw, Save } from 'lucide-react';

interface AdminFloatingSaveBarProps {
  saving: boolean;
  dirty?: boolean;
  previewOpen?: boolean;
  onTogglePreview?: () => void;
  onSave: () => void | Promise<void>;
  onReset?: () => void | Promise<void>;
  saveLabel?: string;
}

/**
 * Persistent bottom-right floating action bar shared across V1 and V2 Admin studios
 * so customization edits can be previewed and published from any scroll position.
 */
export const AdminFloatingSaveBar: React.FC<AdminFloatingSaveBarProps> = ({
  saving,
  dirty = false,
  previewOpen,
  onTogglePreview,
  onSave,
  onReset,
  saveLabel = 'Save Changes',
}) => {
  return (
    <div
      role="region"
      aria-label="Floating Save Toolbar"
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        zIndex: 9200,
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        flexWrap: 'wrap',
        maxWidth: 'calc(100vw - 24px)',
        padding: '10px 14px',
        borderRadius: '9999px',
        background: 'rgba(18, 18, 22, 0.94)',
        color: '#f8fafc',
        border: dirty
          ? '1.5px solid #f59e0b'
          : '1.5px solid rgba(255, 255, 255, 0.18)',
        boxShadow: '0 14px 34px rgba(0, 0, 0, 0.36)',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: '12px',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          paddingInline: '6px',
          color: dirty ? '#fbbf24' : '#a7f3d0',
          fontWeight: 700,
          letterSpacing: '0.04em',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: 8,
            height: 8,
            borderRadius: 9999,
            background: dirty ? '#f59e0b' : '#10b981',
          }}
        />
        {dirty ? 'UNSAVED CHANGES' : 'PUBLISHED'}
      </span>

      {onTogglePreview && (
        <button
          type="button"
          onClick={onTogglePreview}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 12px',
            borderRadius: '9999px',
            border: '1px solid rgba(255, 255, 255, 0.25)',
            background: previewOpen ? 'rgba(255, 255, 255, 0.16)' : 'transparent',
            color: '#f8fafc',
            cursor: 'pointer',
            font: 'inherit',
            fontWeight: 600,
          }}
        >
          {previewOpen ? <EyeOff size={14} /> : <Eye size={14} />}
          <span>{previewOpen ? 'Hide 1:1 Preview' : '1:1 Preview'}</span>
        </button>
      )}

      {onReset && (
        <button
          type="button"
          disabled={saving}
          onClick={() => void onReset()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '7px 11px',
            borderRadius: '9999px',
            border: '1px solid rgba(255, 255, 255, 0.22)',
            background: 'transparent',
            color: '#e2e8f0',
            cursor: saving ? 'not-allowed' : 'pointer',
            opacity: saving ? 0.6 : 1,
            font: 'inherit',
          }}
          title="Reset to defaults"
        >
          <RotateCcw size={13} />
          <span>Reset</span>
        </button>
      )}

      <button
        type="button"
        disabled={saving}
        onClick={() => void onSave()}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '7px',
          padding: '8px 16px',
          borderRadius: '9999px',
          border: 'none',
          background: dirty ? '#f59e0b' : '#ffffff',
          color: '#09090b',
          cursor: saving ? 'not-allowed' : 'pointer',
          opacity: saving ? 0.65 : 1,
          font: 'inherit',
          fontWeight: 800,
          letterSpacing: '0.03em',
        }}
      >
        <Save size={14} />
        <span>{saving ? 'SAVING…' : saveLabel}</span>
      </button>
    </div>
  );
};
