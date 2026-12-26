import React, { useEffect, useMemo, useState } from 'react';
import type {
  CertificateItem,
  PortfolioDataResponse,
} from '../../lib/types';
import { soundEngine } from '../audio/soundEngine';
import {
  buildArchiveShelfGroups,
  buildRuneInscriptions,
  getProjectsForZone,
  paginateRecords,
} from '../world/exhibits/exhibitRegistry';
import {
  CHAPTER_META,
  isDistrictUnlockedForStory,
  type StoryProgressState,
} from '../story/questEngine';
import type { NavPoint } from '../story/navigationSystem';
import {
  DISTRICT_REGIONS,
  INTERACTABLES,
  WORLD_BOUNDS,
  type ZoneId,
} from '../world/worldData';

function safeExternalHref(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/') ? trimmed : undefined;
}

export interface DialogueChoice {
  label: string;
  action: () => void;
}

export interface ActiveDialogue {
  speaker: string;
  speakerKind: 'guide' | 'fisherman' | 'scholar' | 'stairs' | 'self';
  text: string;
  choices?: DialogueChoice[];
}

export type ActiveModalType =
  | { kind: 'projects'; boothId: ZoneId }
  | { kind: 'townhall' }
  | { kind: 'runes' }
  | { kind: 'pond_secret' }
  | { kind: 'resume' }
  | { kind: 'map' }
  | { kind: 'victory' }
  | null;

// ---------------------------------------------------------------------------
// 1. Classic RPG Dialogue Box (matches references/dialogue.png)
// ---------------------------------------------------------------------------
export const RpgDialogueBox: React.FC<{
  dialogue: ActiveDialogue;
  onClose: () => void;
}> = ({ dialogue, onClose }) => {
  const [shownChars, setShownChars] = useState(0);

  useEffect(() => {
    setShownChars(0);
    const interval = window.setInterval(() => {
      setShownChars((prev) => {
        if (prev >= dialogue.text.length) {
          window.clearInterval(interval);
          return prev;
        }
        if (prev % 3 === 0) {
          const basePitch =
            dialogue.speakerKind === 'stairs'
              ? 180
              : dialogue.speakerKind === 'fisherman'
                ? 310
                : dialogue.speakerKind === 'self'
                  ? 460
                  : 400;
          soundEngine.playBlip(basePitch);
        }
        return prev + 2;
      });
    }, 24);
    return () => window.clearInterval(interval);
  }, [dialogue]);

  const fullyRevealed = shownChars >= dialogue.text.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') {
        e.preventDefault();
        if (!fullyRevealed) {
          setShownChars(dialogue.text.length);
        } else if (!dialogue.choices || dialogue.choices.length === 0) {
          soundEngine.playMenuClick();
          onClose();
        }
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialogue, fullyRevealed, onClose]);

  const avatarBg =
    dialogue.speakerKind === 'guide'
      ? '#6fb0d6'
      : dialogue.speakerKind === 'fisherman'
        ? '#e58e49'
        : dialogue.speakerKind === 'scholar'
          ? '#a8c673'
          : dialogue.speakerKind === 'stairs'
            ? '#8c5a35'
            : '#22262e';

  return (
    <div className="rpg-dialogue-overlay">
      <div className="rpg-dialogue-col">
        {dialogue.choices && dialogue.choices.length > 0 && fullyRevealed && (
          <div className="rpg-choices-col">
            {dialogue.choices.map((c, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  soundEngine.playMenuClick();
                  c.action();
                }}
                className="rpg-choice-btn"
              >
                ▶ {c.label}
              </button>
            ))}
          </div>
        )}

        <div
          onClick={() => {
            if (!fullyRevealed) {
              setShownChars(dialogue.text.length);
            } else if (!dialogue.choices || dialogue.choices.length === 0) {
              soundEngine.playMenuClick();
              onClose();
            }
          }}
          className="rpg-dialogue-box"
        >
          <div className="rpg-speaker-tab">{dialogue.speaker}</div>

          <div className="rpg-portrait" style={{ backgroundColor: avatarBg }}>
            {dialogue.speakerKind === 'stairs' ? (
              <svg viewBox="0 0 64 64" width="54" height="54">
                <rect x="8" y="42" width="48" height="10" fill="#d7dce3" stroke="#18181b" strokeWidth="2.5" />
                <rect x="14" y="30" width="40" height="12" fill="#bfc7d3" stroke="#18181b" strokeWidth="2.5" />
                <rect x="20" y="18" width="32" height="12" fill="#9ea8b8" stroke="#18181b" strokeWidth="2.5" />
                <circle cx="28" cy="14" r="3.5" fill="#ff4d3b" />
                <circle cx="42" cy="14" r="3.5" fill="#ff4d3b" />
              </svg>
            ) : (
              <svg viewBox="0 0 64 64" width="54" height="54">
                <circle cx="32" cy="36" r="18" fill="#f6e6f2" stroke="#1d1e22" strokeWidth="2.5" />
                <circle cx="26" cy="34" r="2.8" fill="#1d1e22" />
                <circle cx="38" cy="34" r="2.8" fill="#1d1e22" />
                <line x1="32" y1="35" x2="32" y2="41" stroke={avatarBg} strokeWidth="2.5" />
                {dialogue.speakerKind === 'fisherman' && (
                  <path d="M12 24 L52 24 L42 12 L22 12 Z" fill="#c99352" stroke="#1d1e22" strokeWidth="2.5" />
                )}
              </svg>
            )}
          </div>

          <div className="rpg-dialogue-body">
            <p className="rpg-dialogue-text">{dialogue.text.slice(0, shownChars)}</p>
            <div className="rpg-dialogue-hint">
              {fullyRevealed
                ? dialogue.choices?.length
                  ? 'Select an option ↑'
                  : 'Press Space / Click to continue ▾'
                : 'Click to skip typing'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Roadside Wooden Signpost Pause & Fast-Travel Menu (references/ui ref.jpeg)
// ---------------------------------------------------------------------------
export const SignpostMenuModal: React.FC<{
  muted: boolean;
  onToggleMute: () => void;
  onClose: () => void;
  onFastTravel: (x: number, z: number) => void;
  onReplayCutscene: () => void;
  onResetProgress: () => void;
  onOpenResume: () => void;
  onOpenAccessibility: () => void;
}> = ({
  muted,
  onToggleMute,
  onClose,
  onFastTravel,
  onReplayCutscene,
  onResetProgress,
  onOpenResume,
  onOpenAccessibility,
}) => {
  const [showFastTravel, setShowFastTravel] = useState(false);

  const travelSpots = useMemo(
    () => INTERACTABLES.filter((i) => Boolean(i.fastTravelLabel)),
    []
  );

  return (
    <div className="rpg-modal-backdrop" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="rpg-signpost-stage">
        <div className="rpg-signpost-pole" />

        {!showFastTravel ? (
          <div className="rpg-signpost-planks">
            <div
              style={{
                padding: '4px 16px',
                borderRadius: '999px',
                background: '#24282c',
                color: '#fbf6ea',
                fontSize: '11px',
                fontWeight: 900,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
              }}
            >
              Village Signpost
            </div>

            <SignPlank
              label="Resume Exploring"
              bg="#fff3cf"
              tilt="-1.8deg"
              onClick={() => {
                soundEngine.playMenuClick();
                onClose();
              }}
            />
            <SignPlank
              label="Fast Travel Anywhere →"
              bg="#9fd87a"
              tilt="1.4deg"
              onClick={() => {
                soundEngine.playMenuClick();
                setShowFastTravel(true);
              }}
            />
            <SignPlank
              label="Direct Resume & Contact"
              bg="#8ecae6"
              tilt="-1.2deg"
              onClick={() => {
                soundEngine.playMenuClick();
                onClose();
                onOpenResume();
              }}
            />
            <SignPlank
              label="Accessibility & Quality"
              bg="#d8e2dc"
              tilt="0.9deg"
              onClick={() => {
                soundEngine.playMenuClick();
                onClose();
                onOpenAccessibility();
              }}
            />
            <SignPlank
              label="Replay Staircase Flashback"
              bg="#f7b267"
              tilt="1.9deg"
              onClick={() => {
                soundEngine.playMenuClick();
                onClose();
                onReplayCutscene();
              }}
            />
            <SignPlank
              label={muted ? 'Sound & Haptics: OFF' : 'Sound & Haptics: ON'}
              bg="#e9c46a"
              tilt="-1.1deg"
              onClick={() => {
                onToggleMute();
              }}
            />
            <SignPlank
              label="Reset Adventure Save"
              bg="#f29b9b"
              tilt="1.1deg"
              onClick={() => {
                soundEngine.playMenuClick();
                onClose();
                onResetProgress();
              }}
            />

            <div
              style={{
                marginTop: '6px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: '#fbf6ea',
                border: '2px solid #24282c',
                borderRadius: '999px',
                padding: '6px 16px',
                boxShadow: '0 4px 0 #24282c',
              }}
            >
              <span style={{ fontSize: '11px', fontWeight: 800, color: '#625444' }}>
                Switch Build:
              </span>
              <a
                href="/?preview=v3.2"
                style={{ fontSize: '12px', fontWeight: 900, color: '#2b5876', textDecoration: 'none' }}
              >
                V3.2 (ASCII)
              </a>
              <span style={{ color: '#a89b89' }}>•</span>
              <a
                href="/?preview=v3.1"
                style={{ fontSize: '12px', fontWeight: 900, color: '#2b5876', textDecoration: 'none' }}
              >
                V3.1 (Diary)
              </a>
            </div>
          </div>
        ) : (
          <div className="rpg-modal-card" style={{ maxWidth: '420px', padding: '18px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 900, color: '#24282c' }}>
                Fast Travel Map
              </h3>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMenuClick();
                  setShowFastTravel(false);
                }}
                className="rpg-pill-btn"
                style={{ background: '#e5ddd0', padding: '5px 12px' }}
              >
                ← Back
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {travelSpots.map((spot) => (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    onFastTravel(spot.spawnX ?? spot.x, spot.spawnZ ?? spot.z);
                    onClose();
                  }}
                  className="rpg-card"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 900, color: '#24282c' }}>
                      {spot.fastTravelLabel}
                    </div>
                    <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#6a5c4b' }}>
                      {spot.subtitle}
                    </div>
                  </div>
                  <span style={{ fontSize: '13px', fontWeight: 900, color: '#e88a3e' }}>Warp →</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const SignPlank: React.FC<{
  label: string;
  bg: string;
  tilt: string;
  onClick: () => void;
}> = ({ label, bg, tilt, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    style={{ backgroundColor: bg, transform: `rotate(${tilt})` }}
    className="rpg-plank-btn"
  >
    {label}
  </button>
);

// ---------------------------------------------------------------------------
// 3. Portfolio Showcase Modals
// ---------------------------------------------------------------------------
export const PortfolioContentModal: React.FC<{
  modal: ActiveModalType;
  data: PortfolioDataResponse | null;
  loading: boolean;
  error: string | null;
  storyState?: StoryProgressState;
  playerMapPos?: { x: number; z: number; yaw: number };
  routePoints?: NavPoint[];
  onClose: () => void;
  onFastTravel: (x: number, z: number) => void;
}> = ({ modal, data, loading, error, storyState, playerMapPos, routePoints, onClose, onFastTravel }) => {
  const [showAllProjects, setShowAllProjects] = useState(false);
  const [certFilter, setCertFilter] = useState<'ALL' | 'CLAUDE' | 'KAGGLE' | 'OTHER'>('ALL');
  const [certPage, setCertPage] = useState(0);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    setShowAllProjects(false);
    setCertPage(0);
  }, [modal]);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, onClose]);

  if (!modal) return null;

  const profile = data?.profile;
  const projects = data?.projects ?? [];
  const certs = data?.certificates ?? [];
  const cgpaHistory = data?.cgpaHistory ?? [];
  const customization = data?.customizationV2 || data?.customization;
  const links = customization?.links;
  const skills = customization?.skills;

  const archiveShelves = useMemo(() => buildArchiveShelfGroups(certs), [certs]);
  const activeShelf = archiveShelves.find((s) => s.key === certFilter) ?? archiveShelves[0]!;
  const filteredCerts: CertificateItem[] = activeShelf.items;
  const pagedArchive = useMemo(
    () => paginateRecords(filteredCerts, certPage, 10),
    [filteredCerts, certPage]
  );

  const boothProjects =
    modal.kind === 'projects'
      ? showAllProjects
        ? projects
        : getProjectsForZone(projects, modal.boothId)
      : [];

  const dynamicRunes = useMemo(
    () => buildRuneInscriptions(profile, cgpaHistory, customization, projects),
    [profile, cgpaHistory, customization, projects]
  );

  return (
    <div className="rpg-modal-backdrop" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="rpg-modal-card">
        {/* Modal Header */}
        <div className="rpg-modal-header">
          <div>
            <h2 className="rpg-modal-title">
              {modal.kind === 'projects' && 'Project District Showcase'}
              {modal.kind === 'townhall' && `Town Hall Courtyard — ${certs.length} Certifications`}
              {modal.kind === 'runes' && 'Rune Stone Cove — Academics & Internship'}
              {modal.kind === 'pond_secret' && 'Wishing Pond Memory Revealed!'}
              {modal.kind === 'resume' && 'Karthikeya Ganugula — Resume & Profile'}
              {modal.kind === 'map' && 'Village Map & Fast Travel'}
              {modal.kind === 'victory' && '👑 All Memories Restored — Adventure Complete!'}
            </h2>
            <p className="rpg-modal-sub">
              {modal.kind === 'projects' && 'Live database feed from Neon Postgres'}
              {modal.kind === 'townhall' && 'Plaques, verified credentials & downloadable PDFs'}
              {modal.kind === 'runes' && 'SRM University AP & Forest Ecology Lab Experience'}
              {modal.kind === 'pond_secret' && 'Hidden personal records & athletic achievements'}
              {modal.kind === 'resume' && 'Accessible anytime — zero-barrier recruiter view'}
              {modal.kind === 'map' && 'Click any district to warp straight there'}
              {modal.kind === 'victory' && 'The Sentient Stairs have returned to peaceful garden wood.'}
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

        {/* Scrollable Content */}
        <div className="rpg-modal-scroll">
          {loading && !data && (
            <div className="rpg-card" style={{ textAlign: 'center', fontWeight: 800 }}>
              Loading live Neon Postgres records...
            </div>
          )}
          {error && !data && (
            <div className="rpg-card" style={{ background: '#ffe4e1', fontWeight: 800 }}>
              Database offline note: {error}
            </div>
          )}

          {/* PROJECT DISTRICT */}
          {modal.kind === 'projects' && (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 800, textTransform: 'uppercase', color: '#6e5c48' }}>
                  Showing {boothProjects.length} of {projects.length} builds
                </span>
                <button
                  type="button"
                  onClick={() => setShowAllProjects((v) => !v)}
                  className="rpg-pill-btn amber"
                >
                  {showAllProjects ? 'Filter to This Booth Only' : `Browse All ${projects.length} Projects`}
                </button>
              </div>
              <div className="rpg-grid-2">
                {boothProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="rpg-card"
                    style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px' }}
                  >
                    <div>
                      {proj.image_name && (
                        <div className="rpg-project-thumb">
                          <img src={`/media/projects/${proj.image_name}`} alt={proj.title} loading="lazy" />
                        </div>
                      )}
                      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 900, color: '#24282c' }}>
                          {proj.title}
                        </h3>
                        {proj.period && (
                          <span
                            style={{
                              flexShrink: 0,
                              padding: '2px 8px',
                              borderRadius: '999px',
                              background: '#e4f0d5',
                              border: '1.5px solid #24282c',
                              fontSize: '10px',
                              fontWeight: 800,
                            }}
                          >
                            {proj.period}
                          </span>
                        )}
                      </div>
                      {proj.metric && (
                        <div
                          style={{
                            marginTop: '6px',
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            background: '#ffe4a0',
                            fontSize: '11px',
                            fontWeight: 800,
                            color: '#473311',
                          }}
                        >
                          {proj.metric}
                        </div>
                      )}
                      <p style={{ margin: '8px 0 0', fontSize: '13px', fontWeight: 500, color: '#413930', lineHeight: 1.5 }}>
                        {proj.summary}
                      </p>
                      {proj.stack && (
                        <div style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                          {proj.stack.split(',').map((tech, idx) => (
                            <span key={idx} className="rpg-chip">
                              {tech.trim()}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {safeExternalHref(proj.repo_url) && (
                      <a
                        href={safeExternalHref(proj.repo_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '9px 14px',
                          borderRadius: '12px',
                          background: '#24282c',
                          color: '#fbf6ea',
                          fontSize: '12px',
                          fontWeight: 800,
                          textDecoration: 'none',
                        }}
                      >
                        Open Repository / Demo ↗
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {/* TOWN HALL CERTIFICATIONS — DATA-DRIVEN ARCHIVE SHELVES */}
          {modal.kind === 'townhall' && (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {archiveShelves.map((shelf) => (
                    <button
                      key={shelf.key}
                      type="button"
                      onClick={() => {
                        soundEngine.playMenuClick();
                        setCertFilter(shelf.key);
                        setCertPage(0);
                      }}
                      className="rpg-pill-btn"
                      style={{ background: certFilter === shelf.key ? '#ffe39c' : '#fffdf7' }}
                    >
                      {shelf.label}
                    </button>
                  ))}
                </div>
                {pagedArchive.totalPages > 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      disabled={pagedArchive.clampedPage <= 0}
                      onClick={() => setCertPage((p) => Math.max(0, p - 1))}
                      className="rpg-pill-btn"
                    >
                      ← Prev
                    </button>
                    <span style={{ fontSize: '12px', fontWeight: 800 }}>
                      Shelf {pagedArchive.clampedPage + 1}/{pagedArchive.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={pagedArchive.clampedPage >= pagedArchive.totalPages - 1}
                      onClick={() => setCertPage((p) => p + 1)}
                      className="rpg-pill-btn"
                    >
                      Next →
                    </button>
                  </div>
                )}
              </div>

              <div className="rpg-grid-2">
                {pagedArchive.slice.map((cert) => (
                  <div key={cert.id} className="rpg-card" style={{ display: 'flex', gap: '12px' }}>
                    <div
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: '12px',
                        background: '#efe7d8',
                        border: '1.5px solid #24282c',
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '4px',
                      }}
                    >
                      {cert.logo_name ? (
                        <img
                          src={`/media/logos/${cert.logo_name}`}
                          alt={cert.issuer}
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                          loading="lazy"
                        />
                      ) : (
                        <span style={{ fontSize: '20px' }}>🏅</span>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: '14px', fontWeight: 900, color: '#24282c' }}>
                        {cert.title}
                      </div>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: '#6e5c48' }}>
                        {cert.issuer} • {cert.issued_date}
                      </div>
                      {cert.skills && (
                        <div style={{ marginTop: '4px', fontSize: '11px', color: '#4d4338' }}>
                          {cert.skills}
                        </div>
                      )}
                      <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {cert.file_name && (
                          <a
                            href={`/media/certificates/${cert.file_name}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              padding: '4px 10px',
                              borderRadius: '8px',
                              background: '#9fd87a',
                              border: '1.5px solid #24282c',
                              fontSize: '11px',
                              fontWeight: 800,
                              color: '#1d231a',
                              textDecoration: 'none',
                            }}
                          >
                            View Certificate ↗
                          </a>
                        )}
                        {safeExternalHref(cert.credential_url) && (
                          <a
                            href={safeExternalHref(cert.credential_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              padding: '4px 10px',
                              borderRadius: '8px',
                              background: '#8ecae6',
                              border: '1.5px solid #24282c',
                              fontSize: '11px',
                              fontWeight: 800,
                              color: '#16242b',
                              textDecoration: 'none',
                            }}
                          >
                            Verify ID ↗
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* RUNE STONE COVE */}
          {modal.kind === 'runes' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                className="rpg-card"
                style={{ background: '#343b46', color: '#f5efe3', padding: '18px' }}
              >
                <div style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', color: '#90e0ef' }}>
                  Forest Ecology Lab — Experience Rune
                </div>
                <h3 style={{ margin: '4px 0 2px', fontSize: '18px', fontWeight: 900 }}>
                  AI/ML &amp; Computer Vision Intern
                </h3>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#cbd5e1' }}>
                  Forest Ecology Lab, SRMAP • MAY 2026 — AUG 2026
                </div>
                <p style={{ margin: '8px 0 0', fontSize: '13.5px', color: '#e7dfd1', lineHeight: 1.55 }}>
                  Built automated 3D point cloud forestry analytics, tree height &amp; DBH
                  measurement pipelines, LiDAR canopy segmentation, and an integrated Forest Ecology
                  Management Platform supporting biomass estimation research.
                </p>
              </div>

              <div className="rpg-grid-3">
                <div className="rpg-card">
                  <div style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', color: '#6e5c48' }}>
                    {profile?.current_semester || 'SEMESTER V'}
                  </div>
                  <div style={{ marginTop: '4px', fontSize: '16px', fontWeight: 900 }}>
                    {profile?.institution || 'SRM University AP'}
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#524639' }}>
                    {profile?.degree || 'B.Tech, Computer Science & Engineering'} (
                    {profile?.graduation_year || '2024 - 2028'})
                  </div>
                  <div style={{ marginTop: '8px', fontSize: '20px', fontWeight: 900, color: '#2b7a4b' }}>
                    CGPA {profile?.current_cgpa ?? 9.13} / {profile?.cgpa_scale ?? 10}
                  </div>
                </div>

                <div className="rpg-card">
                  <div style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', color: '#6e5c48' }}>
                    Class XII ({profile?.inter_year || '2024'})
                  </div>
                  <div style={{ marginTop: '4px', fontSize: '16px', fontWeight: 900 }}>
                    {profile?.inter_institution || 'Sr Junior College'}
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#524639' }}>
                    {profile?.inter_stream || 'MPC'} • {profile?.inter_board || 'BIEAP'}
                  </div>
                  <div style={{ marginTop: '8px', fontSize: '20px', fontWeight: 900, color: '#2b5876' }}>
                    {profile?.inter_score || '94.90%'}
                  </div>
                </div>

                <div className="rpg-card">
                  <div style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', color: '#6e5c48' }}>
                    Class X ({profile?.school_year || '2022'})
                  </div>
                  <div style={{ marginTop: '4px', fontSize: '16px', fontWeight: 900 }}>
                    {profile?.school_institution || "Nri's Indian Springs"}
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#524639' }}>
                    {profile?.school_board || 'SSC'}
                  </div>
                  <div style={{ marginTop: '8px', fontSize: '20px', fontWeight: 900, color: '#2b5876' }}>
                    {profile?.school_score || '95.83%'}
                  </div>
                </div>
              </div>

              {dynamicRunes.length > 0 && (
                <div className="rpg-grid-2">
                  {dynamicRunes.map((rune) => (
                    <div key={rune.id} className="rpg-card" style={{ background: '#f8f4ea' }}>
                      <div style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', color: '#2b5876' }}>
                        {rune.heading}
                      </div>
                      <div style={{ marginTop: '3px', fontSize: '13.5px', fontWeight: 800 }}>
                        {rune.summary}
                      </div>
                      <ul style={{ margin: '6px 0 0', paddingLeft: '16px', fontSize: '12px', color: '#473e34' }}>
                        {rune.details.map((d, idx) => (
                          <li key={idx}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              {cgpaHistory.length > 0 && (
                <div className="rpg-card">
                  <div style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', color: '#6e5c48', marginBottom: '8px' }}>
                    Semester-by-Semester Rune Inscriptions
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {cgpaHistory.map((item) => (
                      <div
                        key={item.id}
                        className="rpg-chip"
                        style={{ padding: '6px 12px', border: '1.5px solid #24282c', fontSize: '12px' }}
                      >
                        {item.semester_label}: SGPA {item.sgpa} (CGPA {item.cgpa})
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* WISHING POND SECRET REVEAL */}
          {modal.kind === 'pond_secret' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="rpg-card" style={{ background: '#d7f3fe', color: '#14303d', fontWeight: 700 }}>
                The Wishing Coin ripples down the ramp! Your full identity clicks into focus—glasses,
                navy blazer, and all—unlocking hidden honors beyond code:
              </div>
              <div className="rpg-grid-2">
                <SecretCard
                  badge="National Record"
                  title="India Book of Records"
                  detail="Completed all 8 levels of Hindi examinations by age 11."
                />
                <SecretCard
                  badge="Martial Arts & Chess"
                  title="1st AP Inter-School Taekwondo & 2nd State Karate / Chess"
                  detail="Competitive discipline across state chess boards and martial arts mats."
                />
                <SecretCard
                  badge="Endurance"
                  title="10K Marathon Finisher"
                  detail="Completed 10 kilometres at an 8:12 / km steady pace."
                />
                <SecretCard
                  badge="Academic Quizzes"
                  title="International Olympiad & Quiz Laureate"
                  detail="Multi-round STEM and quiz distinctions alongside 9.13 CGPA engineering study."
                />
              </div>
            </div>
          )}

          {/* RESUME & PROFILE HUB */}
          {modal.kind === 'resume' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                className="rpg-card"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '14px',
                }}
              >
                <div>
                  <h3 style={{ margin: 0, fontSize: '22px', fontWeight: 900 }}>
                    {profile?.full_name || 'Karthikeya Ganugula'}
                  </h3>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#5d5042' }}>
                    {profile?.degree || 'B.Tech, Computer Science & Engineering'} •{' '}
                    {profile?.institution || 'SRM University AP'}
                  </div>
                  <div style={{ marginTop: '4px', fontSize: '12px', fontWeight: 700, color: '#6e5c48' }}>
                    {profile?.location || 'Vijayawada'} • {profile?.availability_status || 'Open to Opportunities'}
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <a
                    href="/resume"
                    target="_blank"
                    rel="noreferrer"
                    className="rpg-pill-btn"
                    style={{ background: '#9fd87a', textDecoration: 'none' }}
                  >
                    Download Official Resume PDF ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      const email = profile?.email || 'karthikeyaganugula07@gmail.com';
                      void navigator.clipboard?.writeText(email);
                      setCopiedEmail(true);
                      soundEngine.playMenuClick();
                    }}
                    className="rpg-pill-btn gold"
                  >
                    {copiedEmail ? 'Email Copied ✓' : 'Copy Email'}
                  </button>
                </div>
              </div>

              {profile?.objective && (
                <div className="rpg-card" style={{ fontSize: '13.5px', color: '#3b332b', lineHeight: 1.5 }}>
                  {profile.objective}
                </div>
              )}

              <div className="rpg-grid-2">
                <div className="rpg-card" style={{ fontSize: '12.5px', fontWeight: 700, lineHeight: 1.65 }}>
                  <div style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', color: '#6e5c48' }}>
                    Contact
                  </div>
                  <div>Email: {profile?.email || 'karthikeyaganugula07@gmail.com'}</div>
                  <div>Phone: {profile?.phone || '+91 9281461306'}</div>
                  <div style={{ marginTop: '10px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {[
                      ['GitHub', links?.githubUrl || 'https://github.com/KarthikIsCodingNow/'],
                      ['LinkedIn', links?.linkedinUrl || 'https://www.linkedin.com/in/karthikeya-ganugula/'],
                      ['LeetCode', links?.leetcodeUrl || 'https://leetcode.com/u/karthikeya2503/'],
                      ['Kaggle', links?.kaggleUrl || 'https://www.kaggle.com/karthikeyaganugula'],
                      ['Instagram', links?.instagramUrl || 'https://www.instagram.com/karthikeyaganugula'],
                    ].map(([label, url]) => (
                      <a
                        key={label}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="rpg-chip"
                        style={{ border: '1.5px solid #24282c', textDecoration: 'none', padding: '4px 10px' }}
                      >
                        {label} ↗
                      </a>
                    ))}
                  </div>
                </div>

                <div className="rpg-card" style={{ fontSize: '12.5px', fontWeight: 700, lineHeight: 1.65 }}>
                  <div style={{ fontSize: '11px', fontWeight: 900, textTransform: 'uppercase', color: '#6e5c48' }}>
                    Technical Arsenal
                  </div>
                  <div>
                    <span style={{ color: '#6e5c48' }}>Languages:</span>{' '}
                    {skills?.languages || 'Python, C, C++, TypeScript, JavaScript, SQL'}
                  </div>
                  <div>
                    <span style={{ color: '#6e5c48' }}>Systems &amp; Web:</span>{' '}
                    {skills?.systemsAndWeb || 'React, Express, Node.js, PostgreSQL, Three.js, ADB'}
                  </div>
                  <div>
                    <span style={{ color: '#6e5c48' }}>AI &amp; Data:</span>{' '}
                    {skills?.aiAndData || 'PyTorch, OpenCV, Open3D, Scikit-learn, Pandas'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* WORLD MAP MODAL — EXPANDED CARTOGRAPHIC MAP & SAFE FAST TRAVEL */}
          {modal.kind === 'map' && (() => {
            const activeMeta = storyState ? CHAPTER_META[storyState.chapter] : CHAPTER_META.PROLOGUE;
            const mapX = (wx: number) =>
              ((wx - WORLD_BOUNDS.minX) / (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX)) * 600;
            const mapZ = (wz: number) =>
              ((wz - WORLD_BOUNDS.minZ) / (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ)) * 520;
            const pPos = playerMapPos ?? { x: 0, z: 5.5, yaw: Math.PI };
            const pDeg = (-pPos.yaw * 180) / Math.PI + 180;

            return (
              <div className="rpg-map-layout">
                <div className="rpg-map-canvas-wrap">
                  <svg viewBox="0 0 600 540" className="rpg-map-svg">
                    {/* Meadow & Outer Woodland Frame */}
                    <rect x="0" y="0" width="600" height="540" fill="#7c9c5e" />
                    <rect x="14" y="14" width="572" height="492" rx="18" fill="#88a868" stroke="#4f6c3a" strokeWidth="4" />

                    {/* Shaded NE Pine Woodland Clearing */}
                    <circle cx={mapX(32)} cy={mapZ(-29)} r="72" fill="#63834a" opacity="0.65" />

                    {/* Stone & Gravel Roads */}
                    <g fill="none" stroke="#d9ceb7" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round">
                      {/* North Civic Avenue */}
                      <path d={`M ${mapX(0)} ${mapZ(6)} L ${mapX(0)} ${mapZ(-32)}`} />
                      {/* Market Lane & West Project Loop */}
                      <path d={`M ${mapX(-4)} ${mapZ(4)} L ${mapX(-23)} ${mapZ(4.5)} L ${mapX(-34)} ${mapZ(10)} L ${mapX(-42.5)} ${mapZ(-2)} L ${mapX(-35.5)} ${mapZ(-15)} L ${mapX(-23)} ${mapZ(-15)} L ${mapX(-20)} ${mapZ(4)}`} />
                      {/* NE Woodland Trail to Rune Cove */}
                      <path d={`M ${mapX(4)} ${mapZ(-29)} L ${mapX(34)} ${mapZ(-27)}`} />
                      {/* East Garden Terrace -> Wishing Pond & Cliff Overlook */}
                      <path d={`M ${mapX(4)} ${mapZ(4)} L ${mapX(31)} ${mapZ(6.5)}`} />
                      <path d={`M ${mapX(33)} ${mapZ(3)} L ${mapX(45.5)} ${mapZ(-10.5)}`} />
                      {/* South Stone Bridge & Orchard Trail */}
                      <path d={`M ${mapX(0)} ${mapZ(7)} L ${mapX(0)} ${mapZ(39)}`} />
                      <path d={`M ${mapX(24)} ${mapZ(6.5)} L ${mapX(24)} ${mapZ(30)} L ${mapX(10)} ${mapZ(33)}`} />
                    </g>

                    {/* Southern Creek Water & Both Bridges */}
                    <path
                      d={`M ${mapX(-57)} ${mapZ(22.4)} Q ${mapX(-10)} ${mapZ(21.4)} ${mapX(18)} ${mapZ(22.0)} T ${mapX(44)} ${mapZ(21.0)}`}
                      fill="none"
                      stroke="#5898a3"
                      strokeWidth="15"
                      strokeLinecap="round"
                    />
                    <rect x={mapX(-2.2)} y={mapZ(18.8)} width={mapX(2.2) - mapX(-2.2)} height={mapZ(25.2) - mapZ(18.8)} rx="3" fill="#e0d6c2" stroke="#4a4035" strokeWidth="2" />
                    <rect x={mapX(22.1)} y={mapZ(18.6)} width={mapX(25.9) - mapX(22.1)} height={mapZ(24.4) - mapZ(18.6)} rx="2" fill="#b48356" stroke="#4a4035" strokeWidth="2" />

                    {/* Wishing Pond & Plaza Circle */}
                    <ellipse cx={mapX(38.4)} cy={mapZ(8.0)} rx="26" ry="22" fill="#5e9ea9" stroke="#85785c" strokeWidth="2.5" />
                    <circle cx={mapX(0)} cy={mapZ(2)} r="24" fill="#d5cbb6" stroke="#85785c" strokeWidth="2.5" />

                    {/* Live A* Objective Route Path */}
                    {routePoints && routePoints.length >= 2 && (
                      <polyline
                        points={routePoints.map((pt) => `${mapX(pt.x).toFixed(1)},${mapZ(pt.z).toFixed(1)}`).join(' ')}
                        fill="none"
                        stroke="#f6c74c"
                        strokeWidth="4.5"
                        strokeDasharray="8 6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Districts & Discovery Status */}
                    {DISTRICT_REGIONS.map((reg) => {
                      const cx = mapX(reg.x);
                      const cy = mapZ(reg.z);
                      const discovered = storyState ? storyState.discoveredLocations.includes(reg.id) : true;
                      const unlocked = storyState ? isDistrictUnlockedForStory(storyState.chapter, reg.id) : true;
                      const isActiveDest = activeMeta.targetDistrict === reg.id;

                      return (
                        <g key={reg.id}>
                          {isActiveDest && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r="26"
                              fill="rgba(255, 209, 102, 0.28)"
                              stroke="#ffd166"
                              strokeWidth="3"
                              strokeDasharray="6 4"
                            />
                          )}
                          <rect
                            x={cx - 50}
                            y={cy - 11}
                            width="100"
                            height="21"
                            rx="10"
                            fill={
                              isActiveDest
                                ? '#fff1bf'
                                : discovered || unlocked
                                  ? 'rgba(246, 241, 228, 0.92)'
                                  : 'rgba(220, 214, 202, 0.78)'
                            }
                            stroke={isActiveDest ? '#c47b1c' : '#3d342a'}
                            strokeWidth={isActiveDest ? '2.2' : '1.4'}
                          />
                          <text
                            x={cx}
                            y={cy + 3}
                            textAnchor="middle"
                            fontSize="10.5"
                            fontWeight="800"
                            fill={discovered || unlocked ? '#24201c' : '#6c655c'}
                          >
                            {!unlocked && !discovered ? `Locked: ${reg.label}` : reg.label}
                          </text>
                        </g>
                      );
                    })}

                    {/* Clickable Fast-Travel Landmarks */}
                    {INTERACTABLES.filter((i) => i.fastTravelLabel).map((spot) => {
                      const mx = mapX(spot.x);
                      const mz = mapZ(spot.z);
                      const isQuestTarget = activeMeta.targetInteractableIds.includes(spot.id);
                      return (
                        <g
                          key={spot.id}
                          style={{ cursor: 'pointer' }}
                          onClick={() => {
                            soundEngine.playMenuClick();
                            onFastTravel(spot.spawnX ?? spot.x, spot.spawnZ ?? spot.z);
                            onClose();
                          }}
                        >
                          <circle
                            cx={mx}
                            cy={mz}
                            r={isQuestTarget ? 7.5 : 5.5}
                            fill={isQuestTarget ? '#f0b342' : '#568a56'}
                            stroke="#24201c"
                            strokeWidth="2"
                          />
                        </g>
                      );
                    })}

                    {/* Player Direction Arrow */}
                    <g transform={`translate(${mapX(pPos.x)}, ${mapZ(pPos.z)}) rotate(${pDeg})`}>
                      <polygon points="0,-10 7.5,8 0,3.5 -7.5,8" fill="#1e242c" stroke="#fff8ea" strokeWidth="2" />
                    </g>

                    {/* Cartographic Legend Strip */}
                    <g transform="translate(18, 514)">
                      <circle cx="8" cy="7" r="5" fill="#f0b342" stroke="#24201c" strokeWidth="1.5" />
                      <text x="18" y="11" fontSize="11" fontWeight="700" fill="#fbf6ea">Active Quest</text>
                      <circle cx="118" cy="7" r="5" fill="#568a56" stroke="#24201c" strokeWidth="1.5" />
                      <text x="128" y="11" fontSize="11" fontWeight="700" fill="#fbf6ea">Landmark Pin</text>
                      <polygon points="228,1 234,12 228,9 222,12" fill="#1e242c" stroke="#fff8ea" strokeWidth="1.3" />
                      <text x="240" y="11" fontSize="11" fontWeight="700" fill="#fbf6ea">You ({Math.round(pPos.x)}, {Math.round(pPos.z)})</text>
                    </g>
                  </svg>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div className="rpg-card" style={{ background: '#fff3ce', padding: '12px' }}>
                    <div style={{ fontSize: '10.5px', fontWeight: 900, textTransform: 'uppercase', color: '#8f4f2b' }}>
                      {activeMeta.badge} Objective
                    </div>
                    <div style={{ fontSize: '13.5px', fontWeight: 900, color: '#24282c', marginTop: '2px' }}>
                      {activeMeta.title}
                    </div>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#524639', marginTop: '3px' }}>
                      {activeMeta.objective}
                    </div>
                  </div>

                  {INTERACTABLES.filter((i) => i.fastTravelLabel).map((spot) => {
                    const isQuestTarget = activeMeta.targetInteractableIds.includes(spot.id);
                    return (
                      <button
                        key={spot.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playMenuClick();
                          onFastTravel(spot.spawnX ?? spot.x, spot.spawnZ ?? spot.z);
                          onClose();
                        }}
                        className="rpg-card"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          textAlign: 'left',
                          cursor: 'pointer',
                          padding: '10px 12px',
                          borderColor: isQuestTarget ? '#c47b1c' : undefined,
                          background: isQuestTarget ? '#fff9e6' : undefined,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '13px', fontWeight: 900, color: '#24282c' }}>
                            {spot.fastTravelLabel}{' '}
                            {isQuestTarget && (
                              <span style={{ fontSize: '10px', color: '#9a5812', marginLeft: '4px' }}>
                                [QUEST]
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', fontWeight: 600, color: '#6a5c4b' }}>
                            {spot.subtitle}
                          </div>
                        </div>
                        <span className="rpg-pill-btn orange" style={{ padding: '4px 10px', fontSize: '11px' }}>
                          Go →
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* ENDING VICTORY CELEBRATION MODAL */}
          {modal.kind === 'victory' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="rpg-card" style={{ background: '#d9f7cb', textAlign: 'center', padding: '20px' }}>
                <div style={{ fontSize: '30px' }}>👑 🪜 🌸</div>
                <h3 style={{ margin: '6px 0', fontSize: '20px', fontWeight: 900, color: '#1d2e18' }}>
                  The 7-Step Sentient Stairs Have Been Tamed!
                </h3>
                <p style={{ margin: '4px auto 0', maxWidth: '520px', fontSize: '13.5px', fontWeight: 600, color: '#2d4227' }}>
                  Every piece of Karthikeya&apos;s story is clear again—no more void mist, no more
                  hallway amnesia. Thank you for playing through this interactive portfolio!
                </p>
              </div>

              <div className="rpg-grid-4">
                <div className="rpg-card" style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '22px', fontWeight: 900 }}>{projects.length}</div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#6e5c48' }}>Live Builds</div>
                </div>
                <div className="rpg-card" style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '22px', fontWeight: 900 }}>{certs.length}</div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#6e5c48' }}>Certifications</div>
                </div>
                <div className="rpg-card" style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '22px', fontWeight: 900, color: '#2b7a4b' }}>
                    {profile?.current_cgpa ?? 9.13}
                  </div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#6e5c48' }}>SRMAP CGPA</div>
                </div>
                <div className="rpg-card" style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '22px', fontWeight: 900, color: '#d97706' }}>100%</div>
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#6e5c48' }}>Identity Clear</div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px', paddingTop: '6px' }}>
                <a
                  href="/resume"
                  target="_blank"
                  rel="noreferrer"
                  className="rpg-pill-btn"
                  style={{ background: '#9fd87a', textDecoration: 'none', padding: '10px 18px', fontSize: '13px' }}
                >
                  Open Official Resume PDF ↗
                </a>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMenuClick();
                    onClose();
                  }}
                  className="rpg-pill-btn gold"
                  style={{ padding: '10px 18px', fontSize: '13px' }}
                >
                  Keep Free-Roaming Village
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const SecretCard: React.FC<{ badge: string; title: string; detail: string }> = ({
  badge,
  title,
  detail,
}) => (
  <div className="rpg-card">
    <span
      style={{
        display: 'inline-block',
        padding: '2px 10px',
        borderRadius: '999px',
        background: '#ffe39c',
        border: '1.5px solid #24282c',
        fontSize: '10px',
        fontWeight: 900,
        textTransform: 'uppercase',
        color: '#473311',
      }}
    >
      {badge}
    </span>
    <h4 style={{ margin: '6px 0 4px', fontSize: '14px', fontWeight: 900, color: '#24282c' }}>{title}</h4>
    <p style={{ margin: 0, fontSize: '12.5px', fontWeight: 500, color: '#524639', lineHeight: 1.5 }}>{detail}</p>
  </div>
);
