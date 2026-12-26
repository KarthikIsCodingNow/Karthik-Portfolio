import React, { useEffect, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  DEFAULT_ACCESSIBILITY_SETTINGS,
  formatKeyCodeLabel,
  type AccessibilitySettings,
  type QualityPreset,
  type RemappableAction,
} from '../settings/accessibilitySettings';

const ACTION_LABELS: Record<RemappableAction, string> = {
  jump: 'Jump',
  interact: 'Interact / Inspect',
  dash: 'Dash / Evade',
  sprint: 'Sprint',
  map: 'Village Map',
  lockCamera: 'Lock / Release Mouse Camera',
  shieldAlt: 'Toggle Shield (Keyboard Alt)',
};

export const AccessibilityModal: React.FC<{
  settings: AccessibilitySettings;
  onChange: (next: AccessibilitySettings) => void;
  onClose: () => void;
}> = ({ settings, onChange, onClose }) => {
  const [rebinding, setRebinding] = useState<RemappableAction | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (rebinding) {
        e.preventDefault();
        e.stopPropagation();
        if (e.code === 'Escape') {
          setRebinding(null);
          return;
        }
        onChange({
          ...settings,
          keybinds: {
            ...settings.keybinds,
            [rebinding]: e.code,
          },
        });
        setRebinding(null);
        soundEngine.playMenuClick();
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [rebinding, settings, onChange, onClose]);

  const setField = <K extends keyof AccessibilitySettings>(key: K, val: AccessibilitySettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  return (
    <div
      className="rpg-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Accessibility, Controls and Graphics Settings"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="rpg-modal-card"
        style={{ maxWidth: '720px' }}
      >
        <div className="rpg-modal-header">
          <div>
            <h2 className="rpg-modal-title">Accessibility, Controls &amp; Quality</h2>
            <p className="rpg-modal-sub">
              Remappable bindings, visual contrast, reduced motion, captions &amp; WebGL presets
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playMenuClick();
              onClose();
            }}
            className="rpg-close-btn"
          >
            Close [Esc]
          </button>
        </div>

        <div className="rpg-modal-scroll" style={{ gap: '16px' }}>
          {/* CONTROLS & REMAP */}
          <section className="rpg-card" aria-label="Control Bindings">
            <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 900 }}>
              1. Controls &amp; Camera
            </h3>
            <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#5c5043' }}>
              Core Controls: WASD moves relative to camera • Space jumps • Left-click toggles Shield ON/OFF (when camera focused) • Escape opens menu.
            </p>
            <div className="rpg-grid-2" style={{ gap: '8px', marginBottom: '12px' }}>
              {(Object.keys(ACTION_LABELS) as RemappableAction[]).map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => setRebinding(act)}
                  className="rpg-setting-row"
                  aria-label={`Rebind ${ACTION_LABELS[act]}`}
                >
                  <span>{ACTION_LABELS[act]}</span>
                  <span className="rpg-keycap" style={{ minWidth: '58px', textAlign: 'center' }}>
                    {rebinding === act ? 'Press key...' : formatKeyCodeLabel(settings.keybinds[act])}
                  </span>
                </button>
              ))}
            </div>

            <div className="rpg-grid-2" style={{ gap: '10px' }}>
              <label className="rpg-slider-label">
                <span>Mouse Sensitivity ({settings.mouseSensitivity.toFixed(1)}x)</span>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={settings.mouseSensitivity}
                  onChange={(e) => setField('mouseSensitivity', Number(e.target.value))}
                />
              </label>

              <label className="rpg-slider-label">
                <span>Default Camera Distance ({settings.cameraDistance.toFixed(1)}m)</span>
                <input
                  type="range"
                  min={5.5}
                  max={14.5}
                  step={0.5}
                  value={settings.cameraDistance}
                  onChange={(e) => setField('cameraDistance', Number(e.target.value))}
                />
              </label>

              <label className="rpg-check-row">
                <input
                  type="checkbox"
                  checked={settings.invertY}
                  onChange={(e) => setField('invertY', e.target.checked)}
                />
                <span>Invert Vertical Camera Look</span>
              </label>

              <label className="rpg-check-row">
                <input
                  type="checkbox"
                  checked={settings.toggleSprint}
                  onChange={(e) => setField('toggleSprint', e.target.checked)}
                />
                <span>Toggle Sprint (tap Shift instead of hold)</span>
              </label>
            </div>
          </section>

          {/* VISUAL ACCESSIBILITY */}
          <section className="rpg-card" aria-label="Visual Accessibility">
            <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 900 }}>
              2. Visual &amp; Motion Comfort
            </h3>
            <div className="rpg-grid-2" style={{ gap: '10px' }}>
              <div className="rpg-slider-label">
                <span>Text Size</span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {(['normal', 'large'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setField('textScale', sz)}
                      className="rpg-pill-btn"
                      style={{ background: settings.textScale === sz ? '#ffe39c' : '#fffdf7' }}
                    >
                      {sz === 'normal' ? 'Standard' : 'Large Text'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rpg-slider-label">
                <span>HUD Scale</span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {([0.9, 1.0, 1.15] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setField('uiScale', sc)}
                      className="rpg-pill-btn"
                      style={{ background: settings.uiScale === sc ? '#ffe39c' : '#fffdf7' }}
                    >
                      {Math.round(sc * 100)}%
                    </button>
                  ))}
                </div>
              </div>

              <label className="rpg-check-row">
                <input
                  type="checkbox"
                  checked={settings.highContrast}
                  onChange={(e) => setField('highContrast', e.target.checked)}
                />
                <span>High-Contrast Outlines &amp; Labels</span>
              </label>

              <label className="rpg-check-row">
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => setField('reducedMotion', e.target.checked)}
                />
                <span>Reduced Motion (calm camera &amp; bloom)</span>
              </label>

              <label className="rpg-check-row">
                <input
                  type="checkbox"
                  checked={settings.cameraShake}
                  onChange={(e) => setField('cameraShake', e.target.checked)}
                />
                <span>Allow Impact Camera Shake</span>
              </label>

              <label className="rpg-slider-label">
                <span>Flash &amp; Glow Intensity ({Math.round(settings.flashIntensity * 100)}%)</span>
                <input
                  type="range"
                  min={0.3}
                  max={1.0}
                  step={0.1}
                  value={settings.flashIntensity}
                  onChange={(e) => setField('flashIntensity', Number(e.target.value))}
                />
              </label>
            </div>
          </section>

          {/* AUDIO & CAPTIONS */}
          <section className="rpg-card" aria-label="Audio Accessibility">
            <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 900 }}>
              3. Audio Channels &amp; Captions
            </h3>
            <div className="rpg-grid-2" style={{ gap: '10px' }}>
              <label className="rpg-slider-label">
                <span>Master Volume ({Math.round(settings.masterVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.masterVolume}
                  onChange={(e) => setField('masterVolume', Number(e.target.value))}
                />
              </label>

              <label className="rpg-slider-label">
                <span>Sound Effects Volume ({Math.round(settings.sfxVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) => setField('sfxVolume', Number(e.target.value))}
                />
              </label>

              <label className="rpg-slider-label">
                <span>Dialogue Voice Blips ({Math.round(settings.dialogueVolume * 100)}%)</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.dialogueVolume}
                  onChange={(e) => setField('dialogueVolume', Number(e.target.value))}
                />
              </label>

              <label className="rpg-check-row">
                <input
                  type="checkbox"
                  checked={settings.captionsEnabled}
                  onChange={(e) => setField('captionsEnabled', e.target.checked)}
                />
                <span>Live Audio Event Captions</span>
              </label>
            </div>
          </section>

          {/* PERFORMANCE QUALITY */}
          <section className="rpg-card" aria-label="Graphics Quality and Performance">
            <h3 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 900 }}>
              4. Graphics Quality &amp; Profiler
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: '6px' }}>
                {(['low', 'medium', 'high'] as QualityPreset[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setField('qualityPreset', q)}
                    className="rpg-pill-btn"
                    style={{
                      background: settings.qualityPreset === q ? '#9fd87a' : '#fffdf7',
                      textTransform: 'capitalize',
                    }}
                  >
                    {q} Quality
                  </button>
                ))}
              </div>
              <label className="rpg-check-row">
                <input
                  type="checkbox"
                  checked={settings.showPerfOverlay}
                  onChange={(e) => setField('showPerfOverlay', e.target.checked)}
                />
                <span>Show Live FPS &amp; Draw Profiler</span>
              </label>
            </div>
          </section>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => {
                soundEngine.playMenuClick();
                onChange(DEFAULT_ACCESSIBILITY_SETTINGS);
              }}
              className="rpg-pill-btn"
              style={{ background: '#efe7d8' }}
            >
              Restore Default Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
