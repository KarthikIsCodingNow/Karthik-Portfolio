import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { TactileEngine } from '../lib/tactile/TactileEngine';

export interface SoundDoodleConfig {
  style: 'circled' | 'icon' | 'minimal';
  scale: number;
  rotation: number;
  color: string;
}

const SOUND_CFG_KEY = 'kg_sound_doodle_v1';

function readCachedSoundConfig(): SoundDoodleConfig {
  try {
    const raw = localStorage.getItem(SOUND_CFG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SoundDoodleConfig>;
      return {
        style:
          parsed.style === 'minimal' || parsed.style === 'icon' || parsed.style === 'circled'
            ? parsed.style
            : 'circled',
        scale: typeof parsed.scale === 'number' ? parsed.scale : 1,
        rotation: typeof parsed.rotation === 'number' ? parsed.rotation : 0,
        color: typeof parsed.color === 'string' ? parsed.color : '',
      };
    }
  } catch {
    // ignore
  }
  return { style: 'circled', scale: 1, rotation: 0, color: '' };
}

interface SoundToggleButtonProps {
  className?: string;
  style?: React.CSSProperties;
}

export const SoundToggleButton: React.FC<SoundToggleButtonProps> = ({
  className = '',
  style,
}) => {
  const [enabled, setEnabled] = useState<boolean>(() => TactileEngine.isAcousticEnabled());
  const [cfg, setCfg] = useState<SoundDoodleConfig>(() => readCachedSoundConfig());

  useEffect(() => {
    const onChanged = (e: Event) => {
      const next = (e as CustomEvent<boolean>).detail;
      if (typeof next === 'boolean') setEnabled(next);
    };
    const onDoodleCfg = (e: Event) => {
      const next = (e as CustomEvent<Partial<SoundDoodleConfig>>).detail;
      if (!next) return;
      setCfg((prev) => {
        const merged: SoundDoodleConfig = {
          style: next.style ?? prev.style,
          scale: next.scale ?? prev.scale,
          rotation: next.rotation ?? prev.rotation,
          color: next.color ?? prev.color,
        };
        try {
          localStorage.setItem(SOUND_CFG_KEY, JSON.stringify(merged));
        } catch {
          // ignore
        }
        return merged;
      });
    };
    window.addEventListener('portfolio:tactile-sound-changed', onChanged);
    window.addEventListener('portfolio:sound-doodle-config', onDoodleCfg);
    return () => {
      window.removeEventListener('portfolio:tactile-sound-changed', onChanged);
      window.removeEventListener('portfolio:sound-doodle-config', onDoodleCfg);
    };
  }, []);

  if (cfg.style === 'minimal') {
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
          color: cfg.color || '#f8fafc',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          boxShadow: '0 4px 14px rgba(0,0,0,0.2)',
          transform: `scale(${cfg.scale}) rotate(${cfg.rotation}deg)`,
          ...style,
        }}
      >
        {enabled ? <Volume2 size={16} /> : <VolumeX size={16} style={{ opacity: 0.65 }} />}
      </button>
    );
  }

  const iconUrl =
    cfg.style === 'icon'
      ? enabled
        ? '/doodles/sound-on-icon.png'
        : '/doodles/sound-off-icon.png'
      : enabled
        ? '/doodles/sound-on-button.png'
        : '/doodles/sound-off-button.png';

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
        top: '12px',
        right: '12px',
        zIndex: 920,
        width: '48px',
        height: '48px',
        padding: 0,
        border: 'none',
        background: 'transparent',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        filter: 'drop-shadow(0 3px 10px rgba(0,0,0,0.24))',
        transform: `scale(${cfg.scale}) rotate(${cfg.rotation}deg)`,
        transition: 'transform 160ms ease, filter 160ms ease',
        ...style,
      }}
    >
      {cfg.color?.trim() ? (
        <span
          aria-hidden="true"
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            backgroundColor: cfg.color.trim(),
            WebkitMaskImage: `url(${iconUrl})`,
            maskImage: `url(${iconUrl})`,
            WebkitMaskSize: 'contain',
            maskSize: 'contain',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            maskPosition: 'center',
          }}
        />
      ) : (
        <img
          src={iconUrl}
          alt=""
          draggable={false}
          style={{ width: '100%', height: '100%', objectFit: 'contain', pointerEvents: 'none' }}
        />
      )}
    </button>
  );
};
