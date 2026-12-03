import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, X } from 'lucide-react';

export interface ReorderableItem {
  id: number;
  title: string;
  subtitle?: string;
}

interface ReorderModalProps {
  open: boolean;
  title: string;
  items: ReorderableItem[];
  saving: boolean;
  onClose: () => void;
  onSaveOrder: (orderedIds: number[]) => Promise<void>;
}

export const ReorderModal: React.FC<ReorderModalProps> = ({
  open,
  title,
  items,
  saving,
  onClose,
  onSaveOrder,
}) => {
  const [draftItems, setDraftItems] = useState<ReorderableItem[]>(items);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setDraftItems(items);
      setDragIndex(null);
      setOverIndex(null);
    }
  }, [open, items]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const moveItem = (fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= draftItems.length ||
      toIdx >= draftItems.length
    ) {
      return;
    }
    setDraftItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  return (
    <div
      className="vm-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div className="vm-lightbox-frame vm-reorder-modal">
        <div className="vm-lightbox-head">
          <div>
            <div
              className="font-mono-meta"
              style={{ fontSize: '11px', color: 'var(--accent)' }}
            >
              DRAG THE END POINT TO ADJUST DISPLAY ORDER
            </div>
            <strong className="font-mono-meta" style={{ fontSize: '15px' }}>
              {title}
            </strong>
          </div>
          <button
            type="button"
            disabled={saving}
            className="vm-btn-pill-light vm-btn-pill-outline-light"
            onClick={onClose}
          >
            <X size={14} style={{ marginRight: '4px' }} />
            ESC
          </button>
        </div>

        <div className="vm-reorder-list">
          {draftItems.map((item, idx) => (
            <div
              key={item.id}
              draggable={!saving}
              onDragStart={(e) => {
                setDragIndex(idx);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(item.id));
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (overIndex !== idx) {
                  setOverIndex(idx);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== idx) {
                  moveItem(dragIndex, idx);
                }
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              className={`vm-reorder-row ${
                dragIndex === idx ? 'is-dragging' : ''
              } ${overIndex === idx && dragIndex !== idx ? 'is-drag-over' : ''}`}
            >
              <div className="vm-reorder-row-info">
                <span
                  className="font-mono-meta"
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    color: 'var(--accent)',
                    minWidth: '28px',
                  }}
                >
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', wordBreak: 'break-word' }}>
                    {item.title}
                  </strong>
                  {item.subtitle && (
                    <div
                      className="font-mono-meta"
                      style={{ fontSize: '11px', opacity: 0.72 }}
                    >
                      {item.subtitle}
                    </div>
                  )}
                </div>
              </div>

              <div className="vm-reorder-handle-group">
                <button
                  type="button"
                  disabled={saving || idx === 0}
                  aria-label={`Move ${item.title} up`}
                  className="vm-reorder-dot-btn"
                  style={{ cursor: 'pointer', opacity: idx === 0 ? 0.35 : 1 }}
                  onClick={() => moveItem(idx, idx - 1)}
                >
                  <ArrowUp size={13} />
                </button>
                <button
                  type="button"
                  disabled={saving || idx === draftItems.length - 1}
                  aria-label={`Move ${item.title} down`}
                  className="vm-reorder-dot-btn"
                  style={{
                    cursor: 'pointer',
                    opacity: idx === draftItems.length - 1 ? 0.35 : 1,
                  }}
                  onClick={() => moveItem(idx, idx + 1)}
                >
                  <ArrowDown size={13} />
                </button>
                <span
                  className="vm-reorder-dot-btn"
                  title="Drag point to reorder"
                  aria-label={`Drag point for ${item.title}`}
                >
                  <span className="vm-reorder-dot" />
                </span>
              </div>
            </div>
          ))}
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
            flexWrap: 'wrap',
            paddingTop: '8px',
          }}
        >
          <button
            type="button"
            disabled={saving}
            className="vm-btn-pill-light vm-btn-pill-outline-light"
            onClick={onClose}
          >
            CANCEL
          </button>
          <button
            type="button"
            disabled={saving || draftItems.length === 0}
            className="vm-btn-pill-light"
            onClick={() => onSaveOrder(draftItems.map((item) => item.id))}
          >
            {saving ? 'SAVING ORDER…' : 'SAVE ORDER'}
          </button>
        </div>
      </div>
    </div>
  );
};
