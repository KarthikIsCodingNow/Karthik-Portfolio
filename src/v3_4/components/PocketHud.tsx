import React, { useEffect, useRef, useState } from 'react';
import { Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { AnimatedLogoBadge } from '../../components/AnimatedLogoBadge';
import type { PocketPlateId, PocketQualityPreset } from '../settings/pocketSettings';
import {
  POCKET_PLATES,
  type PocketBenchDef,
  type PocketPlateDef,
} from '../world/pocketWorldData';

export interface ThrusterDiagEntry {
  id: string;
  hoverErrorY: number;
  verticalVel: number;
  totalRequiredLift: number;
  weightN: number;
  landingLoadN: number;
  tauX: number;
  tauZ: number;
  thrusters: [number, number, number, number];
}

export interface PocketHudProps {
  visitedPlates: PocketPlateId[];
  hoveredPlate: PocketPlateDef | null;
  nearbyBench?: PocketBenchDef | null;
  isSitting?: boolean;
  standingIslandId: string | null;
  jetpackThrottle: number;
  muted: boolean;
  nightMode?: boolean;
  qualityPreset?: PocketQualityPreset;
  originVersion?: string;
  audioCaption?: string | null;
  uiScale: number;
  tubLogoUrl?: string;
  tubLogoText?: string;
  devThrusterDiag?: ThrusterDiagEntry[] | null;
  onOpenPlate: (id: PocketPlateId) => void;
  onToggleMute: () => void;
  onToggleNightMode?: () => void;
  onChangeQualityPreset?: (q: PocketQualityPreset) => void;
  onOpenSettings: () => void;
  onTouchFly: (holding: boolean) => void;
  onInteract: () => void;
  onTouchMove: (dx: number, dz: number) => void;
}

const QUALITY_STOPS: PocketQualityPreset[] = ['low', 'medium', 'high'];

export const PocketHud: React.FC<PocketHudProps> = ({
  visitedPlates,
  hoveredPlate,
  nearbyBench = null,
  isSitting = false,
  standingIslandId,
  jetpackThrottle,
  muted,
  nightMode = false,
  qualityPreset = 'medium',
  originVersion = 'v2',
  uiScale,
  tubLogoUrl = '',
  tubLogoText = 'GK.',
  devThrusterDiag = null,
  onOpenPlate,
  onToggleMute,
  onToggleNightMode,
  onChangeQualityPreset,
  onTouchFly,
  onInteract,
  onTouchMove,
}) => {
  void standingIslandId;
  void jetpackThrottle;

  const returnHref =
    typeof window !== 'undefined' &&
    (window.location.search.includes('from=v1') ||
      document.referrer.includes('preview=v1') ||
      originVersion === 'v1')
      ? '/?preview=v1'
      : '/';

  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);
  const [graphicsOpen, setGraphicsOpen] = useState(false);
  const topRightRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!graphicsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (topRightRef.current && !topRightRef.current.contains(e.target as Node)) {
        setGraphicsOpen(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    return () => window.removeEventListener('pointerdown', onPointerDown, true);
  }, [graphicsOpen]);

  useEffect(() => {
    if (!legalDoc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setLegalDoc(null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [legalDoc]);

  const activeQualityIdx = Math.max(0, QUALITY_STOPS.indexOf(qualityPreset));

  return (
    <div className="v2p-hud-root" style={{ fontSize: `${Math.round(uiScale * 100)}%` }}>
      {/* MINIMALIST CORNERS */}
      <div className="v2p-hud-topbar">
        {/* Top-Left: V2 Brand Logo -> Click returns to origin portfolio; Hover drops plain-text wobbly menu (No numbering) */}
        <div className="v2p-hud-cluster" tabIndex={0}>
          <a
            href={returnHref}
            className="v2p-hud-logo-trigger"
            aria-label="Return to Portfolio Home or hover for quick navigation"
            title={`Click to return to ${originVersion === 'v1' ? 'V1' : 'V2'} Portfolio`}
          >
            <AnimatedLogoBadge
              tubLogoUrl={tubLogoUrl}
              tubLogoText={tubLogoText || 'GK.'}
              darkSurface={nightMode}
              sizePx={60}
              className="v2p-hud-logo-img"
            />
          </a>

          <nav className="v2p-logo-cascade" aria-label="Quick islands & navigation">
            <a href={returnHref} className="v2p-cascade-link" style={{ animationDelay: '0ms' }}>
              Return to Portfolio
            </a>
            {POCKET_PLATES.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenPlate(p.id)}
                className={`v2p-cascade-link${visitedPlates.includes(p.id) ? ' is-visited' : ''}`}
                style={{ animationDelay: `${65 + idx * 50}ms` }}
              >
                {p.shortLabel}
              </button>
            ))}
          </nav>
        </div>

        {/* Top-Right: Day/Night Icon (left of Menu), Menu Icon (morphs into borderless blurred Graphics slider), Mute Icon (below Menu) */}
        <div
          ref={topRightRef}
          className={`v2p-tr-dock${graphicsOpen ? ' is-graphics-open' : ''}`}
          onMouseLeave={() => setGraphicsOpen(false)}
        >
          {/* Rectangular Cutout Blur behind active slider covering the Day/Night & Mute icons smoothly */}
          <div className="v2p-tr-blur-cutout" aria-hidden={!graphicsOpen} />

          {/* Secondary Utility Icons (Dark/Day left of Menu, Sound Mute/Unmute below Menu) */}
          {onToggleNightMode && (
            <button
              type="button"
              className="v2p-hud-bare-icon-btn v2p-tr-night-btn"
              onClick={onToggleNightMode}
              aria-label={nightMode ? 'Switch to Day Mode' : 'Switch to Night Mode'}
              title={nightMode ? 'Day Mode' : 'Night Mode'}
            >
              {nightMode ? <Sun size={20} strokeWidth={2.4} /> : <Moon size={20} strokeWidth={2.4} />}
            </button>
          )}

          <button
            type="button"
            className="v2p-hud-bare-icon-btn v2p-tr-mute-btn"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={20} strokeWidth={2.4} /> : <Volume2 size={20} strokeWidth={2.4} />}
          </button>

          {/* Animated Menu Icon -> Lines glide down & merge into Graphics Slider line with 3 preset dots */}
          <div
            className="v2p-tr-menu-wrap"
            onMouseEnter={() => setGraphicsOpen(true)}
          >
            <button
              type="button"
              className="v2p-hud-bare-icon-btn v2p-tr-menu-btn"
              aria-label="Graphics quality preset slider"
              aria-expanded={graphicsOpen}
              onClick={() => setGraphicsOpen((o) => !o)}
            >
              <span className="v2p-morph-glyph" aria-hidden="true">
                <span className="v2p-morph-bar bar-1" />
                <span className="v2p-morph-bar bar-2" />
                <span className="v2p-morph-bar bar-3" />
              </span>
            </button>

            <div className="v2p-graphics-slider-zone" aria-hidden={!graphicsOpen}>
              <span className="v2p-graphics-title">Graphics</span>
              <div
                className="v2p-graphics-rail-wrap"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const rel = (e.clientX - rect.left) / Math.max(1, rect.width);
                  const picked = rel < 0.33 ? 'low' : rel < 0.67 ? 'medium' : 'high';
                  onChangeQualityPreset?.(picked);
                  setGraphicsOpen(false);
                }}
              >
                <div className="v2p-graphics-rail-line" />
                {QUALITY_STOPS.map((preset, idx) => (
                  <button
                    key={preset}
                    type="button"
                    aria-label={`${preset} graphics`}
                    className={`v2p-graphics-dot${activeQualityIdx === idx ? ' is-selected' : ''}`}
                    style={{ left: `${idx * 50}%` }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeQualityPreset?.(preset);
                      setGraphicsOpen(false);
                    }}
                  >
                    <span className="v2p-graphics-dot-label">{preset}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Game Boy Advance Touch Controls (Bottom-Left Joystick + Bottom-Right Jump/Fly + NW Interact) */}
      <GbaTouchControls
        interactLabel={hoveredPlate ? 'Open' : isSitting ? 'Stand' : nearbyBench ? 'Sit' : null}
        jetpackActive={jetpackThrottle > 0.08}
        onTouchMove={onTouchMove}
        onTouchFly={onTouchFly}
        onInteract={onInteract}
      />

      {/* BOTTOM CORNERS: BOTTOM-RIGHT `?` LEGAL DOCK */}
      <div className="v2p-hud-bottombar">
        {/* Bottom-Right Bare `?` Icon -> Hover expands cleanly for Legal & Privacy Notices only */}
        <div className="v2p-help-dock" tabIndex={0}>
          <div className="v2p-help-popover" role="tooltip">
            <div className="v2p-help-legal-bar" style={{ marginTop: 0, paddingTop: 0, borderTop: 'none' }}>
              <span className="v2p-help-legal-title">Legal &amp; Notices</span>
              <div className="v2p-help-legal-links">
                <a
                  href="#privacy-policy"
                  onClick={(e) => {
                    e.preventDefault();
                    setLegalDoc('privacy');
                  }}
                >
                  Privacy Policy
                </a>
                <span aria-hidden="true">·</span>
                <a
                  href="#terms-cookies"
                  onClick={(e) => {
                    e.preventDefault();
                    setLegalDoc('terms');
                  }}
                >
                  Terms &amp; Storage
                </a>
                <span aria-hidden="true">·</span>
                <a href="/resume" target="_blank" rel="noopener noreferrer">
                  CV / Credits ↗
                </a>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="v2p-hud-bare-icon-btn v2p-help-bare-btn"
            aria-label="Privacy & Legal Info"
            title="Legal Info"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M9.2 8.9a2.85 2.85 0 0 1 5.54.92c0 1.9-2.74 2.38-2.74 4.18M12 17.5h.01"
                stroke="currentColor"
                strokeWidth="2.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Compact Legal / Privacy Disclosure Modal opened via bottom-right ? links */}
      {legalDoc && (
        <div
          className="v2p-legal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={legalDoc === 'privacy' ? 'Privacy Policy' : 'Terms & Local Storage'}
          onClick={() => setLegalDoc(null)}
        >
          <div className="v2p-legal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="v2p-legal-head">
              <h3>{legalDoc === 'privacy' ? 'Privacy Policy' : 'Terms, Local Storage & Credits'}</h3>
              <button
                type="button"
                className="v2s-close-circle"
                onClick={() => setLegalDoc(null)}
                aria-label="Close legal notice"
              >
                ×
              </button>
            </div>
            {legalDoc === 'privacy' ? (
              <div className="v2p-legal-body">
                <p>
                  <strong>Zero Third-Party Ad Tracking:</strong> This interactive portfolio experience does not sell personal data, load third-party ad networks, or track visitors across other websites.
                </p>
                <p>
                  <strong>Portfolio Data Source:</strong> Profile details, projects, certificates, and academic records displayed in this world are read from the portfolio API (`/data/portfolio.json`, `/resume`, and `/media/*`).
                </p>
                <p>
                  <strong>Contact Requests:</strong> Direct email (`karthikeyaganugula07@gmail.com`) and external profile links (GitHub, LinkedIn, Kaggle, LeetCode) open third-party platforms governed by their own policies.
                </p>
              </div>
            ) : (
              <div className="v2p-legal-body">
                <p>
                  <strong>Local Storage Preferences:</strong> Only functional browser preferences (explored island plates, audio mute/volume, graphics preset, and accessibility toggles) are stored locally in `localStorage`. You can reset this anytime inside Settings.
                </p>
                <p>
                  <strong>Intellectual Property &amp; Credits:</strong> Portfolio content, software builds, and V3.4 world implementation © 2026 Karthikeya Ganugula. Supporting stylized diorama props and field ambience include open/CC0 &amp; Pixabay nature assets adapted for interactive presentation.
                </p>
              </div>
            )}
            <div className="v2p-legal-foot">
              <button
                type="button"
                className="v2s-mono-pill-btn"
                onClick={() => setLegalDoc(legalDoc === 'privacy' ? 'terms' : 'privacy')}
              >
                Switch to {legalDoc === 'privacy' ? 'Terms & Storage' : 'Privacy Policy'}
              </button>
              <a href="/resume" target="_blank" rel="noopener noreferrer" className="v2s-mono-pill-btn is-accent">
                Official /resume ↗
              </a>
            </div>
          </div>
        </div>
      )}

      {/* DEV-ONLY THRUSTER PHYSICS DIAGNOSTIC INSTRUMENTATION (F9 or ?debug=thrusters) */}
      {import.meta.env.DEV && devThrusterDiag && devThrusterDiag.length > 0 && (
        <div
          style={{
            position: 'fixed',
            left: '14px',
            bottom: '14px',
            width: '320px',
            background: 'rgba(14, 18, 22, 0.90)',
            color: '#e6f7fa',
            border: '1px solid #38bdf8',
            borderRadius: '10px',
            padding: '10px 12px',
            fontFamily: 'JetBrains Mono, monospace',
            fontSize: '10.5px',
            lineHeight: 1.4,
            pointerEvents: 'none',
            zIndex: 80,
          }}
        >
          <div style={{ fontWeight: 900, color: '#ffff02', marginBottom: '6px' }}>
            DEV THRUSTER DIAGNOSTICS (F9 to hide)
          </div>
          {devThrusterDiag.map((d) => (
            <div key={d.id} style={{ marginBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.12)', paddingBottom: '4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                <span>{d.id}</span>
                <span>errY={d.hoverErrorY.toFixed(3)}m vy={d.verticalVel.toFixed(2)}</span>
              </div>
              <div>
                lift={d.totalRequiredLift.toFixed(1)}N / {d.weightN.toFixed(1)}N (load +{d.landingLoadN.toFixed(1)}N) τ=({d.tauX.toFixed(0)},{d.tauZ.toFixed(0)})
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', marginTop: '2px' }}>
                {d.thrusters.map((t, idx) => (
                  <span key={idx} style={{ color: t > 1.15 ? '#ff9f43' : '#9eeaf9' }}>
                    T{idx}:{t.toFixed(2)}x
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

function GbaTouchControls({
  interactLabel,
  jetpackActive,
  onTouchMove,
  onTouchFly,
  onInteract,
}: {
  interactLabel: string | null;
  jetpackActive: boolean;
  onTouchMove: (dx: number, dz: number) => void;
  onTouchFly: (holding: boolean) => void;
  onInteract: () => void;
}) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const flyPointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [joyActive, setJoyActive] = useState(false);
  const [flyHeld, setFlyHeld] = useState(false);

  const MAX_RADIUS = 36;

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS && dist > 0.0001) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnobOffset({ x: dx, y: dy });
    const nx = dx / MAX_RADIUS;
    const ny = dy / MAX_RADIUS;
    const mag = Math.hypot(nx, ny);
    if (mag < 0.11) {
      onTouchMove(0, 0);
    } else {
      onTouchMove(nx, ny);
    }
  };

  const releaseStick = () => {
    joyPointerIdRef.current = null;
    setJoyActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onTouchMove(0, 0);
  };

  const releaseFly = () => {
    flyPointerIdRef.current = null;
    setFlyHeld(false);
    onTouchFly(false);
  };

  return (
    <div
      className="v34-gba-controls"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Bottom-Left Analog GBA Thumbstick */}
      <div
        ref={padRef}
        className={`v34-gba-joystick${joyActive ? ' is-active' : ''}`}
        role="application"
        aria-label="Movement joystick"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          joyPointerIdRef.current = e.pointerId;
          setJoyActive(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore unsupported synthetic pointer capture
          }
          updateStickFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyPointerIdRef.current !== e.pointerId) return;
          e.preventDefault();
          updateStickFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (joyPointerIdRef.current !== e.pointerId) return;
          e.preventDefault();
          releaseStick();
        }}
        onPointerCancel={releaseStick}
        onLostPointerCapture={releaseStick}
      >
        <div className="v34-gba-joy-cross" aria-hidden="true" />
        <div
          className="v34-gba-joy-knob"
          style={{
            transform: `translate3d(${knobOffset.x.toFixed(1)}px, ${knobOffset.y.toFixed(1)}px, 0)`,
          }}
        />
      </div>

      {/* Bottom-Right Low-Poly 2D Jump/Fly (Up Arrow) + Diagonally North-West Interact Action Cluster */}
      <div
        className="v34-gba-actions"
        onContextMenu={(e) => e.preventDefault()}
      >
        {interactLabel && (
          <button
            type="button"
            className="v34-gba-btn-interact"
            aria-label={interactLabel}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onInteract();
            }}
          >
            <span className="v34-gba-btn-sit">
              {interactLabel.toLowerCase().includes('sit') ? 'Sit' : interactLabel.toLowerCase().includes('stand') ? 'Up' : '✦'}
            </span>
          </button>
        )}

        <button
          type="button"
          className={`v34-gba-btn-jump${flyHeld || jetpackActive ? ' is-active' : ''}`}
          aria-label="Jump or hold to fly"
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            flyPointerIdRef.current = e.pointerId;
            setFlyHeld(true);
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            onTouchFly(true);
          }}
          onPointerUp={(e) => {
            if (flyPointerIdRef.current !== e.pointerId) return;
            e.preventDefault();
            releaseFly();
          }}
          onPointerCancel={releaseFly}
          onLostPointerCapture={releaseFly}
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m18 15-6-6-6 6" />
          </svg>
        </button>
      </div>
    </div>
  );
}
