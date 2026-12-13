import React, { useState } from 'react';
import { BookmarkPlus, Eye, EyeOff, History, RotateCcw, Save, Undo2 } from 'lucide-react';

export interface SavedVersionItem {
  version_tag: string;
  created_at: string;
}

interface AdminFloatingSaveBarProps {
  saving: boolean;
  dirty?: boolean;
  previewOpen?: boolean;
  onTogglePreview?: () => void;
  onSave: () => void | Promise<void>;
  onReset?: () => void | Promise<void>;
  onUndo?: () => void;
  canUndo?: boolean;
  versions?: SavedVersionItem[];
  onSaveVersion?: (tag: string) => void | Promise<void>;
  onRestoreVersion?: (tag: string) => void | Promise<void>;
  saveLabel?: string;
}

/**
 * Persistent bottom-right floating action bar shared across V1 and V2 Admin studios
 * with Undo, 1:1 Preview toggle, Version Snapshot selector/creator, Reset, and Save.
 */
export const AdminFloatingSaveBar: React.FC<AdminFloatingSaveBarProps> = ({
  saving,
  dirty = false,
  previewOpen,
  onTogglePreview,
  onSave,
  onReset,
  onUndo,
  canUndo = false,
  versions,
  onSaveVersion,
  onRestoreVersion,
  saveLabel = 'Save Changes',
}) => {
  const [selectedVer, setSelectedVer] = useState<string>('');
  const [newVerInputOpen, setNewVerInputOpen] = useState(false);
  const [newVerTag, setNewVerTag] = useState('');

  const activeVer = selectedVer || versions?.[0]?.version_tag || '';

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
        {dirty ? 'UNSAVED' : 'LIVE'}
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
          <span>{previewOpen ? 'Hide Preview' : '1:1 Preview'}</span>
        </button>
      )}

      {onUndo && (
        <button
          type="button"
          disabled={saving || !canUndo}
          onClick={onUndo}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '7px 11px',
            borderRadius: '9999px',
            border: '1px solid rgba(255, 255, 255, 0.22)',
            background: 'transparent',
            color: '#e2e8f0',
            cursor: saving || !canUndo ? 'not-allowed' : 'pointer',
            opacity: saving || !canUndo ? 0.45 : 1,
            font: 'inherit',
          }}
          title="Undo last change"
        >
          <Undo2 size={13} />
          <span>Undo</span>
        </button>
      )}

      {versions && versions.length > 0 && onRestoreVersion && (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
          <select
            aria-label="Select preset version"
            value={activeVer}
            onChange={(e) => setSelectedVer(e.target.value)}
            style={{
              padding: '6px 8px',
              borderRadius: '9999px',
              border: '1px solid rgba(255,255,255,0.22)',
              background: '#1e1e26',
              color: '#f8fafc',
              font: 'inherit',
              fontSize: '11px',
            }}
          >
            {versions.map((v) => (
              <option key={v.version_tag} value={v.version_tag}>
                v{v.version_tag}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={saving || !activeVer}
            onClick={() => activeVer && void onRestoreVersion(activeVer)}
            title={`Restore v${activeVer}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '6px 10px',
              borderRadius: '9999px',
              border: '1px solid rgba(255,255,255,0.22)',
              background: 'transparent',
              color: '#e2e8f0',
              cursor: 'pointer',
              font: 'inherit',
              fontSize: '11px',
            }}
          >
            <History size={12} />
            <span>Load</span>
          </button>
        </div>
      )}

      {onSaveVersion && (
        newVerInputOpen ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newVerTag.trim()) return;
              void onSaveVersion(newVerTag.trim());
              setNewVerTag('');
              setNewVerInputOpen(false);
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            <input
              type="text"
              value={newVerTag}
              onChange={(e) => setNewVerTag(e.target.value)}
              placeholder="1.0.2"
              autoFocus
              style={{
                width: '72px',
                padding: '5px 8px',
                borderRadius: '9999px',
                border: '1px solid rgba(255,255,255,0.3)',
                background: '#1e1e26',
                color: '#fff',
                font: 'inherit',
                fontSize: '11px',
              }}
            />
            <button
              type="submit"
              style={{
                padding: '6px 9px',
                borderRadius: '9999px',
                border: 'none',
                background: '#38bdf8',
                color: '#09090b',
                fontWeight: 700,
                cursor: 'pointer',
                font: 'inherit',
                fontSize: '11px',
              }}
            >
              Save Ver
            </button>
          </form>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={() => setNewVerInputOpen(true)}
            title="Save current state as a version"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '7px 10px',
              borderRadius: '9999px',
              border: '1px solid rgba(255, 255, 255, 0.22)',
              background: 'transparent',
              color: '#e2e8f0',
              cursor: 'pointer',
              font: 'inherit',
              fontSize: '11px',
            }}
          >
            <BookmarkPlus size={13} />
            <span>Save Ver</span>
          </button>
        )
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
          gap: '6px',
          padding: '8px 15px',
          borderRadius: '9999px',
          border: 'none',
          background: dirty ? '#f59e0b' : '#ffffff',
          color: '#09090b',
          cursor: saving ? 'not-allowed' : 'pointer',
          opacity: saving ? 0.65 : 1,
          font: 'inherit',
          fontWeight: 800,
        }}
      >
        <Save size={14} />
        <span>{saving ? 'Saving...' : saveLabel}</span>
      </button>
    </div>
  );
};
