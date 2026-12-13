import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { TactileEngine } from '../lib/tactile/TactileEngine';

interface SoundToggleButtonProps {
  className?: string;
  style?: React.CSSProperties;
}

export const SoundToggleButton: React.FC<SoundToggleButtonProps> = ({
  className = '',
  style,
}) => {
  const [enabled, setEnabled] = useState<boolean>(() => TactileEngine.isAcousticEnabled());

  useEffect(() => {
    const onChanged = (e: Event) => {
      const next = (e as CustomEvent<boolean>).detail;
      if (typeof next === 'boolean') setEnabled(next);
    };
    window.addEventListener('portfolio:tactile-sound-changed', onChanged);
    return () => window.removeEventListener('portfolio:tactile-sound-changed', onChanged);
  }, []);

  return (
    <button
      type="button"
      data-tactile="medium"
      aria-label={enabled ? 'Mute interactive sound' : 'Enable interactive sound'}
      aria-pressed={enabled}
      title={enabled ? 'Sound ON (click to mute)' : 'Sound OFF (click to enable)'}
      className={`kg-sound-toggle-btn no-print ${className}`.trim()}
      onClick={(e) => {
        e.stopPropagation();
        TactileEngine.setAcousticAssist(!enabled);
      }}
      style={{
        position: 'fixed',
        top: '14px',
        right: '14px',
        zIndex: 920,
        width: '36px',
        height: '36px',
        borderRadius: '9999px',
        border: '1px solid rgba(128, 128, 128, 0.35)',
        background: 'rgba(18, 18, 22, 0.72)',
        color: '#f8fafc',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        boxShadow: '0 4px 14px rgba(0,0,0,0.2)',
        ...style,
      }}
    >
      {enabled ? <Volume2 size={16} /> : <VolumeX size={16} style={{ opacity: 0.65 }} />}
    </button>
  );
};
