import React, { useState } from 'react';
import {
  extractFilesFromDataTransfer,
  readFilesFromClipboardApi,
} from '../utils/clipboardUpload';

interface ClipboardFileZoneProps {
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  hint?: string;
  buttonClassName?: string;
  onFiles: (files: File[]) => void | Promise<void>;
  onError?: (msg: string) => void;
  children?: React.ReactNode;
}

/**
 * Wraps any admin file upload input with drag-and-drop, Cmd/Ctrl+V paste,
 * and a one-click "Paste from Clipboard" action.
 */
export const ClipboardFileZone: React.FC<ClipboardFileZoneProps> = ({
  accept,
  multiple = false,
  disabled = false,
  hint = 'Click here & press Cmd/Ctrl+V, drag & drop, or use Paste button',
  buttonClassName = 'mono-pill-btn',
  onFiles,
  onError,
  children,
}) => {
  const [dragOver, setDragOver] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [lastStatus, setLastStatus] = useState<string>('');

  const dispatchPicked = async (files: File[]) => {
    if (disabled) return;
    if (files.length === 0) {
      const msg = 'No compatible image or file found in clipboard/drop.';
      setLastStatus(msg);
      onError?.(msg);
      return;
    }
    const picked = multiple ? files : [files[0]];
    setLastStatus(
      picked.length === 1
        ? `Ready: ${picked[0].name}`
        : `Ready: ${picked.length} pasted files`
    );
    await onFiles(picked);
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const dt = e.clipboardData;
    const hasFile =
      Boolean(dt?.files?.length) ||
      Array.from(dt?.items || []).some((it) => it.kind === 'file') ||
      (dt?.getData('text/plain') || '').startsWith('data:');
    if (!hasFile) return;

    e.preventDefault();
    e.stopPropagation();
    const files = await extractFilesFromDataTransfer(dt, accept);
    await dispatchPicked(files);
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const files = await extractFilesFromDataTransfer(e.dataTransfer, accept);
    await dispatchPicked(files);
  };

  const handleClipboardButton = async () => {
    if (disabled || pasting) return;
    setPasting(true);
    try {
      const files = await readFilesFromClipboardApi(accept);
      await dispatchPicked(files);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Press Cmd/Ctrl+V while this box is focused to paste.';
      setLastStatus(msg);
      onError?.(msg);
    } finally {
      setPasting(false);
    }
  };

  return (
    <div
      tabIndex={0}
      onPaste={(e) => void handlePaste(e)}
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragOver) setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => void handleDrop(e)}
      style={{
        border: dragOver ? '2px dashed currentColor' : '1px dashed rgba(127,127,127,0.45)',
        borderRadius: 8,
        padding: '10px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        outline: 'none',
        transition: 'border-color 140ms ease, background-color 140ms ease',
        backgroundColor: dragOver ? 'rgba(127,127,127,0.08)' : 'transparent',
      }}
    >
      {children}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '8px',
          justifyContent: 'space-between',
        }}
      >
        <button
          type="button"
          className={buttonClassName}
          disabled={disabled || pasting}
          onClick={() => void handleClipboardButton()}
        >
          {pasting ? 'PASTING…' : 'PASTE FROM CLIPBOARD'}
        </button>
        <span style={{ fontSize: '11px', opacity: 0.72 }}>
          {lastStatus || hint}
        </span>
      </div>
    </div>
  );
};
