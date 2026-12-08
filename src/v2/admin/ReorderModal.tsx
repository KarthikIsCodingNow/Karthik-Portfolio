import { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';

export interface ReorderItem {
  id: number;
  title: string;
  subtitle?: string;
}

interface ReorderModalProps {
  title: string;
  items: ReorderItem[];
  onClose: () => void;
  onSave: (orderedIds: number[]) => Promise<void>;
}

export function ReorderModal({ title, items, onClose, onSave }: ReorderModalProps) {
  const [list, setList] = useState<ReorderItem[]>(items);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return;
    const next = [...list];
    const [picked] = next.splice(from, 1);
    next.splice(to, 0, picked);
    setList(next);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(list.map((item) => item.id));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <span className="mono">DRAG OR STEP TO REORDER</span>
            <h3 className="project-card-title" style={{ marginTop: '4px' }}>
              {title}
            </h3>
          </div>
          <button type="button" className="modal-close-circle" onClick={onClose} aria-label="Close reorder modal">
            ×
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
          {list.map((item, idx) => (
            <div
              key={item.id}
              draggable
              onDragStart={() => setDragIndex(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIndex !== null) {
                  move(dragIndex, idx);
                  setDragIndex(null);
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '10px 12px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
                cursor: 'grab',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <GripVertical size={16} />
                <span className="mono" style={{ width: '24px' }}>
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div>
                  <div style={{ fontWeight: 600 }}>{item.title}</div>
                  {item.subtitle && (
                    <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--color-ink-muted)' }}>
                      {item.subtitle}
                    </div>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  className="square-icon-btn"
                  disabled={idx === 0}
                  aria-label="Move up"
                  onClick={() => move(idx, idx - 1)}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  className="square-icon-btn"
                  disabled={idx === list.length - 1}
                  aria-label="Move down"
                  onClick={() => move(idx, idx + 1)}
                >
                  <ArrowDown size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button type="button" className="mono-pill-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="mono-pill-btn primary" disabled={saving} onClick={handleSave}>
            {saving ? 'Saving...' : 'Save Order'}
          </button>
        </div>
      </div>
    </div>
  );
}
