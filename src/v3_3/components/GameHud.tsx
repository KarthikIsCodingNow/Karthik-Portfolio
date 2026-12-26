import React from 'react';
import { CHAPTER_META, type StoryChapter } from '../story/questEngine';
import type { NavPoint } from '../story/navigationSystem';
import type { CharacterMemoryState } from '../world/characterRig';
import { POND_CENTER_X, POND_CENTER_Z } from '../world/environment/wishingPond';
import { INTERACTABLES, WORLD_BOUNDS, type InteractablePoint } from '../world/worldData';

export type HotbarSlotId = 1 | 2 | 3 | 4 | 5 | 6;

export interface PerfMetrics {
  fps: number;
  calls: number;
  tris: number;
  quality: string;
}

export interface GameHudProps {
  hp: number;
  maxHp: number;
  storyChapter: StoryChapter;
  memoryPct: number;
  memoryState: CharacterMemoryState;
  playerMapPos: { x: number; z: number; yaw: number };
  routePoints?: NavPoint[];
  pointerLocked?: boolean;
  telescopeMode?: boolean;
  onExitTelescope?: () => void;
  sittingBench?: boolean;
  onStandUp?: () => void;
  onTouchLook?: (dx: number, dy: number) => void;
  visitedZones: string[];
  dashReady: boolean;
  hasCoin: boolean;
  coinThrown: boolean;
  selectedSlot: HotbarSlotId;
  onSelectSlot: (slot: HotbarSlotId) => void;
  shieldActive: boolean;
  onToggleShield: () => void;
  onToggleCameraLock: () => void;
  onOpenSettings: () => void;
  audioCaption?: string | null;
  perfMetrics?: PerfMetrics | null;
  uiScale?: number;
  bossActive: boolean;
  bossHp: number;
  bossDefeated: boolean;
  onBypassBoss: () => void;
  nearbyInteractable: InteractablePoint | null;
  onInteract: () => void;
  onJump: () => void;
  onDash: () => void;
  onOpenMenu: () => void;
  onOpenResume: () => void;
  onOpenVictory: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onTouchMove: (dx: number, dz: number) => void;
}

const UNLOCK_KEYS: Array<keyof CharacterMemoryState> = [
  'shoes',
  'pants',
  'shirt',
  'blazer',
  'head',
];

export const GameHud: React.FC<GameHudProps> = ({
  hp,
  maxHp,
  storyChapter,
  memoryPct,
  memoryState,
  playerMapPos,
  routePoints,
  pointerLocked,
  telescopeMode,
  onExitTelescope,
  sittingBench,
  onStandUp,
  onTouchLook,
  visitedZones,
  dashReady,
  hasCoin,
  coinThrown,
  selectedSlot,
  onSelectSlot,
  shieldActive,
  onToggleShield,
  onToggleCameraLock,
  onOpenSettings,
  audioCaption,
  perfMetrics,
  uiScale = 1.0,
  bossActive,
  bossHp,
  bossDefeated,
  onBypassBoss,
  nearbyInteractable,
  onInteract,
  onJump,
  onDash,
  onOpenMenu,
  onOpenResume,
  onOpenVictory,
  muted,
  onToggleMute,
  onTouchMove,
}) => {
  const showBrainBar = memoryPct >= 50;
  const chapterMeta = CHAPTER_META[storyChapter];

  const normX = (wx: number) =>
    ((wx - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * 100;
  const normZ = (wz: number) =>
    ((wz - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ)) * 100;

  if (telescopeMode) {
    return (
      <div className="rpg-telescope-overlay">
        <div className="rpg-telescope-reticle" />
        <div className="rpg-telescope-topbar">
          <div className="rpg-telescope-badge">
            Brass Overlook Spyglass • Drag or Move Mouse to Aim East
          </div>
          <button type="button" onClick={onExitTelescope} className="rpg-pill-btn orange">
            Exit Telescope [E / Esc]
          </button>
        </div>
        <div className="rpg-telescope-bottom">
          <div className="rpg-telescope-badge" style={{ color: '#f6f1e4' }}>
            Focus: Look ESE toward the hillside pavilion across the pond valley
          </div>
        </div>
      </div>
    );
  }

  const pondX = normX(POND_CENTER_X);
  const pondZ = normZ(POND_CENTER_Z);
  const plazaX = normX(0);
  const plazaZ = normZ(2);
  const questX = normX(chapterMeta.targetPosition.x);
  const questZ = normZ(chapterMeta.targetPosition.z);

  return (
    <div className="rpg-hud" style={{ fontSize: `${Math.round(uiScale * 100)}%` }}>
      {/* COMPACT TOP BAR */}
      <div className="rpg-hud-top">
        <div className="rpg-quest-card">
          <div className="rpg-quest-chapter">
            {chapterMeta.badge} — {chapterMeta.title}
          </div>
          <div className="rpg-quest-label">
            <span className="rpg-quest-dot" />
            <span>{chapterMeta.objective}</span>
          </div>
          <div className="rpg-pip-row" title="Costume Memories Restored">
            {UNLOCK_KEYS.map((key) => (
              <span
                key={key}
                className={`rpg-pip ${memoryState[key] ? 'unlocked' : ''}`}
              />
            ))}
            <span className="rpg-pip-pct">{memoryPct}% • {chapterMeta.destinationLabel}</span>
          </div>
        </div>

        {bossActive && !bossDefeated && (
          <div className="rpg-boss-bar">
            <div className="rpg-boss-header">
              <span className="rpg-boss-title">The Sentient Stairs</span>
              <span className="rpg-boss-hp-text">{bossHp} / 7 Steps</span>
            </div>
            <div className="rpg-boss-steps">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className={`rpg-boss-step ${i >= bossHp ? 'broken' : ''}`} />
              ))}
            </div>
            <div className="rpg-boss-subrow">
              <span>Left-Click (or V) Toggles Shield • Time click to Parry!</span>
              <button type="button" onClick={onBypassBoss} className="rpg-boss-bypass-btn">
                Resolve
              </button>
            </div>
          </div>
        )}

        <div className="rpg-hud-topright">
          <div className="rpg-btn-row">
            {bossDefeated && (
              <button type="button" onClick={onOpenVictory} className="rpg-pill-btn gold">
                Summary
              </button>
            )}
            <button type="button" onClick={onOpenResume} className="rpg-pill-btn amber">
              Resume
            </button>
            <button type="button" onClick={onToggleMute} className="rpg-pill-btn" title="Toggle Audio">
              {muted ? 'Muted' : 'Sound'}
            </button>
            <button type="button" onClick={onOpenSettings} className="rpg-pill-btn" title="Accessibility & Graphics Settings">
              Settings
            </button>
            <button type="button" onClick={onOpenMenu} className="rpg-pill-btn orange">
              Menu
            </button>
          </div>
          {perfMetrics && (
            <div className="rpg-perf-badge" aria-label="Live Renderer Performance">
              {perfMetrics.fps} FPS • {perfMetrics.calls} calls • {(perfMetrics.tris / 1000).toFixed(1)}k tris • {perfMetrics.quality.toUpperCase()}
            </div>
          )}

          <div className="rpg-compass-wrap" title="Expanded Village Compass (Press M for Full Map)">
            <svg viewBox="0 0 100 100" className="rpg-radar-svg">
              {/* Southern Creek ribbon & bridges */}
              <path
                d={`M 4 ${normZ(22)} Q 50 ${normZ(22.3)} 87 ${normZ(21)}`}
                fill="none"
                stroke="#5897a2"
                strokeWidth="2.8"
              />
              <rect x={normX(-2)} y={normZ(20)} width="4" height="4.5" fill="#d9ceb8" />
              <rect x={normX(23)} y={normZ(20)} width="3" height="4.2" fill="#a8794d" />

              <ellipse cx={pondX} cy={pondZ} rx="6.5" ry="5.5" fill="#61a1ab" stroke="#9e8564" strokeWidth="1" />
              <circle cx={plazaX} cy={plazaZ} r="6.2" fill="#c6bfb0" stroke="#9e8564" strokeWidth="0.9" />

              {routePoints && routePoints.length >= 2 && (
                <polyline
                  points={routePoints.map((pt) => `${normX(pt.x).toFixed(1)},${normZ(pt.z).toFixed(1)}`).join(' ')}
                  fill="none"
                  stroke="#ffd166"
                  strokeWidth="2.1"
                  strokeDasharray="3 2"
                  strokeLinecap="round"
                />
              )}

              {/* Active Quest Target Halo */}
              <circle
                cx={questX}
                cy={questZ}
                r="6.2"
                fill="none"
                stroke="#ffd166"
                strokeWidth="1.6"
                strokeDasharray="2.5 2"
              />

              {INTERACTABLES.map((spot) => {
                const mx = normX(spot.x);
                const mz = normZ(spot.z);
                const done = spot.id === 'stairs_boss' ? bossDefeated : visitedZones.includes(spot.id);
                const isTarget = chapterMeta.targetInteractableIds.includes(spot.id);
                return (
                  <circle
                    key={spot.id}
                    cx={mx}
                    cy={mz}
                    r={isTarget ? 3.1 : spot.id === 'stairs_boss' ? 3.0 : 2.1}
                    fill={isTarget ? '#ffd166' : done ? '#4e804e' : spot.id === 'stairs_boss' ? '#c95e49' : '#c8bca6'}
                    stroke="#2b2621"
                    strokeWidth="0.8"
                  />
                );
              })}

              {(() => {
                const px = normX(playerMapPos.x);
                const pz = normZ(playerMapPos.z);
                const deg = (-playerMapPos.yaw * 180) / Math.PI + 180;
                return (
                  <g transform={`translate(${px}, ${pz}) rotate(${deg})`}>
                    <polygon points="0,-5 3.8,4 0,2 -3.8,4" fill="#1e242c" stroke="#f6f1e4" strokeWidth="0.9" />
                  </g>
                );
              })()}
            </svg>
          </div>
        </div>
      </div>

      {/* COMPACT BOTTOM BAR */}
      <div className="rpg-hud-bottom-wrap">
        {sittingBench ? (
          <button type="button" onClick={onStandUp} className="rpg-interact-prompt">
            <span className="rpg-keycap">E</span>
            <span style={{ fontSize: '13px', fontWeight: 800, color: '#2b2621' }}>
              Stand Up from Bench
            </span>
          </button>
        ) : (
          nearbyInteractable && (
            <button type="button" onClick={onInteract} className="rpg-interact-prompt">
              <span className="rpg-keycap">E</span>
              <span style={{ fontSize: '13px', fontWeight: 800, color: '#2b2621' }}>
                {nearbyInteractable.title}
              </span>
            </button>
          )
        )}

        {!sittingBench && (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', pointerEvents: 'auto' }}>
            <button
              type="button"
              onClick={onToggleCameraLock}
              className="rpg-pill-btn"
              style={{ fontSize: '11px', padding: '5px 11px', background: pointerLocked ? '#cde9b6' : '#fbf6ea' }}
              aria-pressed={Boolean(pointerLocked)}
            >
              {pointerLocked ? 'Camera Focused [Esc Unlock]' : 'Lock Mouse Camera [C / Click]'}
            </button>
            <div className="rpg-cam-hint" style={{ pointerEvents: 'none' }}>
              [Space] Jump • [L-Click / V] Shield • [Q] Dash • [Wheel] Zoom
            </div>
          </div>
        )}

        {audioCaption && (
          <div className="rpg-caption-bar" role="status" aria-live="polite">
            Audio: {audioCaption}
          </div>
        )}

        <div className="rpg-hud-bottom">
          {/* Sleek Health & >=50% Brain Memory Gauges */}
          <div className="rpg-bars-card">
            <div className="rpg-bar-row">
              <div className="rpg-emblem">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="#c94b3e" stroke="#352f29" strokeWidth="1.8">
                  <path d="M12 20.5s-7.5-4.7-9.2-9.2C1.6 8 3.8 4.8 7.1 4.8c2 0 3.7 1.1 4.9 2.7 1.2-1.6 2.9-2.7 4.9-2.7 3.3 0 5.5 3.2 4.3 6.5-1.7 4.5-9.2 9.2-9.2 9.2z" />
                </svg>
              </div>
              <div className="rpg-capsule-track">
                <div
                  className="rpg-capsule-fill hp"
                  style={{ width: `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%` }}
                />
                <span className="rpg-capsule-label">
                  {hp}/{maxHp}
                </span>
              </div>
            </div>

            {showBrainBar && (
              <div className="rpg-bar-row">
                <div className="rpg-emblem brain">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="#d97c9b" stroke="#352f29" strokeWidth="1.7">
                    <path d="M9.5 4a3.5 3.5 0 0 0-3.4 2.7A3 3 0 0 0 4 9.5c0 1 .5 1.9 1.3 2.4A3.2 3.2 0 0 0 5 15a3.2 3.2 0 0 0 3 2.9c.6 1.2 1.8 2.1 3.3 2.1.3 0 .5 0 .7-.1V4.5A3.5 3.5 0 0 0 9.5 4Zm5 0a3.5 3.5 0 0 0-2.5.5v15.4c.2.1.4.1.7.1 1.5 0 2.7-.9 3.3-2.1A3.2 3.2 0 0 0 19 15c0-.6-.2-1.2-.3-1.7.8-.5 1.3-1.4 1.3-2.4a3 3 0 0 0-2.1-2.8A3.5 3.5 0 0 0 14.5 4Z" />
                  </svg>
                </div>
                <div className="rpg-capsule-track">
                  <div className="rpg-capsule-fill memory" style={{ width: `${memoryPct}%` }} />
                  <span className="rpg-capsule-label">{memoryPct}%</span>
                </div>
              </div>
            )}
          </div>

          {/* Slim Handcrafted 6-Slot Hotbar with Custom Vector Icons (No emojis!) */}
          <div className="rpg-hotbar">
            <HotbarButton
              slot={1}
              selected={selectedSlot === 1}
              activeHighlight={shieldActive}
              label="Shield"
              onClick={() => onSelectSlot(1)}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="#845330" stroke="#2b2621" strokeWidth="1.8">
                <path d="M5 4h14v8.5c0 4.5-7 7.5-7 7.5s-7-3-7-7.5V4z" />
                <line x1="12" y1="4.5" x2="12" y2="19.5" stroke="#452712" strokeWidth="1.2" />
              </svg>
            </HotbarButton>

            <HotbarButton
              slot={2}
              selected={selectedSlot === 2}
              dimmed={!hasCoin && !coinThrown}
              label={coinThrown ? 'Wished' : hasCoin ? 'Coin' : '---'}
              onClick={() => onSelectSlot(2)}
            >
              <svg viewBox="0 0 24 24" width="20" height="20">
                <circle
                  cx="12"
                  cy="12"
                  r="8"
                  fill={hasCoin || coinThrown ? '#dfb34c' : '#cfc7b6'}
                  stroke="#2b2621"
                  strokeWidth="1.8"
                />
                <polygon points="12,7 13.5,10.5 17,11 14.2,13.5 15,17 12,15 9,17 9.8,13.5 7,11 10.5,10.5" fill="#52360c" opacity="0.65" />
              </svg>
            </HotbarButton>

            <HotbarButton slot={3} selected={selectedSlot === 3} label="Certs" onClick={() => onSelectSlot(3)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#2b2621" strokeWidth="1.8">
                <circle cx="12" cy="9.5" r="5" fill="#d9a441" />
                <path d="M9.5 13.5L8 20l4-2 4 2-1.5-6.5" fill="#a85243" />
              </svg>
            </HotbarButton>

            <HotbarButton slot={4} selected={selectedSlot === 4} label="Runes" onClick={() => onSelectSlot(4)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="#707882" stroke="#2b2621" strokeWidth="1.8">
                <polygon points="12,3 18,7 17,20 7,20 6,7" />
                <line x1="12" y1="8" x2="12" y2="16" stroke="#76e3df" strokeWidth="2" />
                <line x1="9" y1="11" x2="15" y2="11" stroke="#76e3df" strokeWidth="2" />
              </svg>
            </HotbarButton>

            <HotbarButton slot={5} selected={selectedSlot === 5} label="Map" onClick={() => onSelectSlot(5)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="#e9dfc7" stroke="#2b2621" strokeWidth="1.8">
                <polygon points="3,6 9,4 15,6 21,4 21,18 15,20 9,18 3,20" />
                <line x1="9" y1="4" x2="9" y2="18" />
                <line x1="15" y1="6" x2="15" y2="20" />
              </svg>
            </HotbarButton>

            <HotbarButton slot={6} selected={selectedSlot === 6} label="Resume" onClick={() => onSelectSlot(6)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="#faf4e4" stroke="#2b2621" strokeWidth="1.8">
                <rect x="6" y="4" width="12" height="16" rx="2" />
                <line x1="9" y1="9" x2="15" y2="9" />
                <line x1="9" y1="13" x2="15" y2="13" />
                <line x1="9" y1="17" x2="13" y2="17" />
              </svg>
            </HotbarButton>
          </div>

          <button
            type="button"
            onClick={onToggleShield}
            className={`rpg-shield-pill ${shieldActive ? 'active' : ''}`}
            aria-pressed={shieldActive}
            aria-label="Toggle Shield"
          >
            <span>Shield: {shieldActive ? 'ON' : 'OFF'}</span>
          </button>

          <div className="rpg-dash-pill" title="Dash Cooldown (Press Q)">
            <span>Dash [Q]</span>
            <span className={`rpg-dash-dot ${dashReady ? 'ready' : ''}`} />
          </div>

          {/* Mobile Touch Controls */}
          <div className="rpg-touch-controls">
            {onTouchLook && (
              <div style={{ display: 'flex', gap: '3px' }}>
                <TouchPadBtn label="⟲" onHold={(on) => onTouchLook(on ? -1 : 0, 0)} />
                <TouchPadBtn label="⟳" onHold={(on) => onTouchLook(on ? 1 : 0, 0)} />
              </div>
            )}
            <div className="rpg-dpad">
              <div />
              <TouchPadBtn label="▲" onHold={(on) => onTouchMove(0, on ? -1 : 0)} />
              <div />
              <TouchPadBtn label="◀" onHold={(on) => onTouchMove(on ? -1 : 0, 0)} />
              <TouchPadBtn label="▼" onHold={(on) => onTouchMove(0, on ? 1 : 0)} />
              <TouchPadBtn label="▶" onHold={(on) => onTouchMove(on ? 1 : 0, 0)} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ display: 'flex', gap: '4px' }}>
                <button type="button" onClick={onInteract} className="rpg-pill-btn orange" style={{ padding: '5px 10px', fontSize: '11px' }}>
                  Act (E)
                </button>
                <button type="button" onClick={onJump} className="rpg-pill-btn" style={{ background: '#f2c86b', color: '#24282c', padding: '5px 10px', fontSize: '11px' }}>
                  Jump
                </button>
              </div>
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  type="button"
                  onClick={onToggleShield}
                  className="rpg-pill-btn"
                  style={{ background: shieldActive ? '#4e804e' : '#5b7a8c', color: '#fff', padding: '5px 9px', fontSize: '10px' }}
                >
                  Shield {shieldActive ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={onDash}
                  className="rpg-pill-btn"
                  style={{ background: '#578052', color: '#fff', padding: '5px 9px', fontSize: '10px' }}
                >
                  Dash
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface HotbarButtonProps {
  slot: HotbarSlotId;
  selected: boolean;
  activeHighlight?: boolean;
  dimmed?: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}

const HotbarButton: React.FC<HotbarButtonProps> = ({
  slot,
  selected,
  activeHighlight,
  dimmed,
  label,
  onClick,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`rpg-slot-btn ${activeHighlight ? 'active' : selected ? 'selected' : ''} ${dimmed ? 'dimmed' : ''}`}
  >
    <span className="rpg-slot-num">{slot}</span>
    <div style={{ marginTop: '3px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </div>
    <span className="rpg-slot-label">{label}</span>
  </button>
);

const TouchPadBtn: React.FC<{ label: string; onHold: (active: boolean) => void }> = ({
  label,
  onHold,
}) => (
  <button
    type="button"
    onPointerDown={() => onHold(true)}
    onPointerUp={() => onHold(false)}
    onPointerCancel={() => onHold(false)}
    onPointerLeave={() => onHold(false)}
    className="rpg-dpad-btn"
  >
    {label}
  </button>
);
