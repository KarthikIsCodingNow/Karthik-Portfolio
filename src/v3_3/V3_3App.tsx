import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { usePortfolioData } from '../lib/usePortfolioData';
import { soundEngine } from './audio/soundEngine';
import './styles/rpg.css';
import { AccessibilityModal } from './components/AccessibilityModal';
import {
  PortfolioContentModal,
  RpgDialogueBox,
  SignpostMenuModal,
  type ActiveDialogue,
  type ActiveModalType,
} from './components/DialogueAndModals';
import { GameHud, type HotbarSlotId, type PerfMetrics } from './components/GameHud';
import { IntroCutscene } from './components/IntroCutscene';
import {
  createInitialJumpState,
  createInitialShieldState,
  evaluateShieldDefense,
  requestJump,
  stepJumpState,
  toggleShieldState,
} from './controls/controlState';
import {
  getQualityProfileConfig,
  loadAccessibilitySettings,
  saveAccessibilitySettings,
  type AccessibilitySettings,
} from './settings/accessibilitySettings';
import {
  advanceQuestForAction,
  CHAPTER_META,
  createFreshSave,
  deriveMemoryFromChapter,
  discoverDistrict,
  getChapterNpcDialogue,
  getMemoryProgress,
  LEGACY_SAVE_KEY,
  migrateAndLoadSave,
  STORAGE_KEY,
  type StoryProgressState,
} from './story/questEngine';
import {
  computeNavigationRoute,
  type NavPoint,
} from './story/navigationSystem';
import { createCameraController, type CameraMode } from './world/camera/cameraController';
import { ART_PALETTE, createMaterialBank } from './world/materials/artBible';
import { sharedPhysicsWorld } from './world/physics/collisionSystem';
import type { PlayerBodyState } from './world/physics/physicsWorld';
import {
  calculateClockAngles,
  createSkyAndAtmosphere,
} from './world/environment/skyAndAtmosphere';
import { createWindAndWayfindingSystem } from './world/environment/windAndParticles';
import { createVaperCharacterRig } from './world/characterRig';
import { buildCozyWorld } from './world/cozyWorldBuilder';
import {
  createStairBlockProjectile,
  createStairsBossRig,
} from './world/stairsBossMesh';
import {
  DISTRICT_REGIONS,
  INTERACTABLES,
  type InteractablePoint,
} from './world/worldData';

function loadInitialStoryState(): StoryProgressState {
  try {
    const v2Raw = localStorage.getItem(STORAGE_KEY);
    if (v2Raw) return migrateAndLoadSave(v2Raw);
    const v1Raw = localStorage.getItem(LEGACY_SAVE_KEY);
    if (v1Raw) return migrateAndLoadSave(v1Raw);
  } catch {
    // Ignore storage errors
  }
  return createFreshSave();
}

interface DustParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ActiveProjectile {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  reflected: boolean;
  life: number;
}

interface FlyingCoinAnim {
  mesh: THREE.Mesh;
  t: number;
  duration: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function angleDiff(a: number, b: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export const V3_3App: React.FC = () => {
  const { data, loading, error } = usePortfolioData();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const initialStory = useRef<StoryProgressState>(loadInitialStoryState()).current;

  const [storyState, setStoryState] = useState<StoryProgressState>(initialStory);
  const showIntro = !storyState.introSeen;
  const memoryState = deriveMemoryFromChapter(storyState.chapter);
  const memoryPct = getMemoryProgress(memoryState);
  const hasCoin = storyState.hasCoin;
  const coinThrown = storyState.wishedAtPond;
  const bossDefeated = storyState.bossDefeated;

  const [hp, setHp] = useState(5);
  const maxHp = 5;

  const [visitedZones, setVisitedZones] = useState<string[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<HotbarSlotId>(1);
  const [shieldActive, setShieldActive] = useState(false);
  const [dashReady, setDashReady] = useState(true);

  const [bossActive, setBossActive] = useState(false);
  const [bossHp, setBossHp] = useState(initialStory.bossDefeated ? 0 : 7);

  const [playerMapPos, setPlayerMapPos] = useState({ x: 0, z: 5.6, yaw: Math.PI });
  const [nearbyInteractable, setNearbyInteractable] = useState<InteractablePoint | null>(
    null
  );
  const [dialogue, setDialogue] = useState<ActiveDialogue | null>(null);
  const [modal, setModal] = useState<ActiveModalType>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(() =>
    loadAccessibilitySettings()
  );
  const [audioCaption, setAudioCaption] = useState<string | null>(null);
  const [perfMetrics, setPerfMetrics] = useState<PerfMetrics | null>(null);
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [telescopeMode, setTelescopeMode] = useState(false);
  const [sittingBench, setSittingBench] = useState(false);
  const [routePoints, setRoutePoints] = useState<NavPoint[]>([]);

  // Refs synced cleanly into the 60fps Three.js loop
  const keysRef = useRef<Set<string>>(new Set());
  const touchDirRef = useRef({ x: 0, z: 0 });
  const touchLookRef = useRef({ dx: 0, dy: 0 });
  const accessibilityRef = useRef(accessibility);
  const jumpStateRef = useRef(createInitialJumpState());
  const shieldControlRef = useRef(createInitialShieldState());
  const interactAnimTimerRef = useRef(0);
  const toggleSprintLatchedRef = useRef(false);
  const gamepadPrevButtonsRef = useRef<boolean[]>([]);
  const canvasDomRef = useRef<HTMLCanvasElement | null>(null);
  const cameraDistanceSyncRef = useRef<((dist: number) => void) | null>(null);
  const qualityApplyRef = useRef<((cfg: ReturnType<typeof getQualityProfileConfig>) => void) | null>(null);
  const handleToggleShieldRef = useRef<() => void>(() => {});
  const handleTriggerJumpRef = useRef<() => void>(() => {});
  const handleInteractRef = useRef<() => void>(() => {});
  const triggerDashRef = useRef<() => void>(() => {});
  const playerBodyRef = useRef<PlayerBodyState>({
    x: 0,
    y: 0,
    z: 5.6,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.PI,
    radius: 0.46,
    grounded: true,
    surface: 'stone',
  });
  const playerPosRef = useRef(new THREE.Vector3(0, 0, 5.6));
  const playerVelRef = useRef(new THREE.Vector3(0, 0, 0));
  const playerYawRef = useRef(Math.PI);
  const parryFlashRef = useRef(0);
  const dashTimerRef = useRef(0);
  const dashCooldownRef = useRef(0);
  const celebrateTimerRef = useRef(0);
  const throwTimerRef = useRef(0);
  const shieldRaisedAtRef = useRef(0);
  const pausedRef = useRef(false);
  const shieldActiveRef = useRef(false);
  const bossActiveRef = useRef(false);
  const bossHpRef = useRef(bossDefeated ? 0 : 7);
  const bossDefeatedRef = useRef(bossDefeated);
  const telescopeModeRef = useRef(false);
  const sittingBenchRef = useRef(false);
  const telescopeResetRef = useRef<(() => void) | null>(null);
  const storyStateRef = useRef(storyState);
  const memoryStateRef = useRef(memoryState);
  const visitedRef = useRef<Set<string>>(new Set(visitedZones));
  const nearbyRef = useRef<InteractablePoint | null>(null);
  const coinThrowTriggerRef = useRef<(() => void) | null>(null);
  const worldSyncBeaconRef = useRef<(() => void) | null>(null);
  const worldSyncProjectsRef = useRef<(() => void) | null>(null);
  const worldSyncPortraitRef = useRef<(() => void) | null>(null);
  const dialogueOpenRef = useRef(false);
  const projectsRef = useRef(data?.projects ?? []);
  const customizationRef = useRef(data?.customizationV2 || data?.customization || null);
  const profileNameRef = useRef(data?.profile?.full_name || 'Karthikeya Ganugula');
  const healOrbTriggerRef = useRef<(() => void) | null>(null);
  const bossAttackTimerRef = useRef(1.2);
  const bossTelegraphPlayedRef = useRef(false);
  const hitFlashTimerRef = useRef(0);
  const propBumpSoundCooldownRef = useRef(0);

  // Save state sequentially to localStorage v2
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storyState));
    } catch {
      // Ignore storage quota errors
    }
  }, [storyState]);

  useEffect(() => {
    storyStateRef.current = storyState;
    memoryStateRef.current = deriveMemoryFromChapter(storyState.chapter);
    worldSyncBeaconRef.current?.();
  }, [storyState]);

  useEffect(() => {
    visitedRef.current = new Set(visitedZones);
    worldSyncBeaconRef.current?.();
  }, [visitedZones, bossDefeated]);

  useEffect(() => {
    accessibilityRef.current = accessibility;
    saveAccessibilitySettings(accessibility);
    soundEngine.setVolumes(
      accessibility.masterVolume,
      accessibility.sfxVolume,
      accessibility.dialogueVolume
    );
    cameraDistanceSyncRef.current?.(accessibility.cameraDistance);
    qualityApplyRef.current?.(
      getQualityProfileConfig(accessibility.qualityPreset, accessibility.reducedMotion)
    );
    if (!accessibility.showPerfOverlay) setPerfMetrics(null);
  }, [accessibility]);

  useEffect(() => {
    let timer: number | undefined;
    soundEngine.setCaptionListener((label) => {
      if (!accessibilityRef.current.captionsEnabled) return;
      setAudioCaption(label);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setAudioCaption(null), 2200);
    });
    return () => {
      if (timer) window.clearTimeout(timer);
      soundEngine.setCaptionListener(null);
    };
  }, []);

  useEffect(() => {
    const anyOverlay = showIntro || Boolean(dialogue) || Boolean(modal) || menuOpen || settingsOpen;
    pausedRef.current = anyOverlay || telescopeMode || sittingBench;
    dialogueOpenRef.current = Boolean(dialogue);
    if (anyOverlay && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }, [showIntro, dialogue, modal, menuOpen, settingsOpen, telescopeMode, sittingBench]);

  useEffect(() => {
    telescopeModeRef.current = telescopeMode;
  }, [telescopeMode]);

  useEffect(() => {
    sittingBenchRef.current = sittingBench;
  }, [sittingBench]);

  useEffect(() => {
    projectsRef.current = data?.projects ?? [];
    worldSyncProjectsRef.current?.();
    customizationRef.current = data?.customizationV2 || data?.customization || null;
    profileNameRef.current = data?.profile?.full_name || 'Karthikeya Ganugula';
    worldSyncPortraitRef.current?.();
  }, [data?.projects, data?.customization, data?.customizationV2, data?.profile?.full_name]);

  useEffect(() => {
    bossActiveRef.current = bossActive;
  }, [bossActive]);

  useEffect(() => {
    bossHpRef.current = bossHp;
  }, [bossHp]);

  useEffect(() => {
    bossDefeatedRef.current = bossDefeated;
  }, [bossDefeated]);

  const showToastMsg = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  const markVisited = useCallback((zoneId: string) => {
    setVisitedZones((prev) => (prev.includes(zoneId) ? prev : [...prev, zoneId]));
  }, []);

  const applyQuestAction = useCallback(
    (action: Parameters<typeof advanceQuestForAction>[1]) => {
      const current = storyStateRef.current;
      const result = advanceQuestForAction(current, action);
      if (!result.advanced) return result;

      storyStateRef.current = result.nextState;
      setStoryState(result.nextState);

      if (result.unlockedMemory) {
        const prevPct = getMemoryProgress(deriveMemoryFromChapter(current.chapter));
        const nextPct = getMemoryProgress(deriveMemoryFromChapter(result.nextState.chapter));
        const crossedHalfway = prevPct < 50 && nextPct >= 50;
        soundEngine.playMemoryUnlock(crossedHalfway);
        celebrateTimerRef.current = 0.78;

        const nextMeta = CHAPTER_META[result.nextState.chapter];
        const prevMeta = result.chapterCompleted ? CHAPTER_META[result.chapterCompleted] : null;
        if (crossedHalfway) {
          showToastMsg(
            `60% Memories Restored! Brain Meter Unlocked & ${prevMeta?.rewardLabel ?? 'White Shirt'} Restored!`
          );
        } else if (nextPct === 100) {
          showToastMsg('100% Identity Restored! Epilogue unlocked!');
        } else {
          showToastMsg(
            `${prevMeta?.rewardLabel ?? 'Memory'} Restored (${nextPct}%) — Next: ${nextMeta.destinationLabel}`
          );
        }
      }
      return result;
    },
    [showToastMsg]
  );

  const triggerDash = useCallback(() => {
    if (pausedRef.current || dashCooldownRef.current > 0) return;
    dashTimerRef.current = 0.22;
    dashCooldownRef.current = 1.05;
    setDashReady(false);
    soundEngine.playDash();

    const yaw = playerYawRef.current;
    playerVelRef.current.set(Math.sin(yaw) * 20.5, 0, Math.cos(yaw) * 20.5);
  }, []);

  const handleToggleShield = useCallback(() => {
    if (pausedRef.current) return;
    soundEngine.unlock();
    const next = toggleShieldState(shieldControlRef.current, performance.now());
    shieldControlRef.current = next;
    shieldActiveRef.current = next.active;
    shieldRaisedAtRef.current = next.raisedAtMs;
    setShieldActive(next.active);
    if (next.active) {
      soundEngine.playShieldRaise();
      soundEngine.emitCaption('Shield Raised');
    } else {
      soundEngine.playMenuClick();
      soundEngine.emitCaption('Shield Lowered');
    }
  }, []);

  const handleTriggerJump = useCallback(() => {
    if (pausedRef.current) return;
    soundEngine.unlock();
    requestJump(jumpStateRef.current);
  }, []);

  const handleToggleCameraLock = useCallback(() => {
    const domEl = canvasDomRef.current;
    if (!domEl) return;
    soundEngine.unlock();
    if (document.pointerLockElement === domEl) {
      document.exitPointerLock?.();
    } else {
      void domEl.requestPointerLock?.();
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !soundEngine.muted;
    soundEngine.setMuted(nextMuted);
    setMuted(nextMuted);
    if (!nextMuted) {
      soundEngine.playMenuClick();
    }
  }, []);

  const handleFastTravel = useCallback(
    (x: number, z: number) => {
      setTelescopeMode(false);
      setSittingBench(false);
      playerPosRef.current.set(x, 0, z);
      playerVelRef.current.set(0, 0, 0);
      playerBodyRef.current.x = x;
      playerBodyRef.current.y = 0;
      playerBodyRef.current.z = z;
      playerBodyRef.current.vx = 0;
      playerBodyRef.current.vy = 0;
      playerBodyRef.current.vz = 0;
      setPlayerMapPos({ x, z, yaw: playerYawRef.current });
      showToastMsg('Fast Traveled across the village!');
    },
    [showToastMsg]
  );

  const handleResetProgress = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_SAVE_KEY);
    } catch {
      // Ignore
    }
    const fresh = createFreshSave();
    storyStateRef.current = fresh;
    setStoryState(fresh);
    setTelescopeMode(false);
    setSittingBench(false);
    setVisitedZones([]);
    setHp(5);
    setBossHp(7);
    bossHpRef.current = 7;
    setBossActive(false);
    bossActiveRef.current = false;
    bossDefeatedRef.current = false;
    playerPosRef.current.set(0, 0, 5.6);
    playerVelRef.current.set(0, 0, 0);
    playerBodyRef.current.x = 0;
    playerBodyRef.current.y = 0;
    playerBodyRef.current.z = 5.6;
    playerBodyRef.current.vx = 0;
    playerBodyRef.current.vy = 0;
    playerBodyRef.current.vz = 0;
    showToastMsg('Adventure reset cleanly!');
  }, [showToastMsg]);

  const handleBypassBoss = useCallback(() => {
    setBossHp(0);
    bossHpRef.current = 0;
    setBossActive(false);
    bossActiveRef.current = false;
    bossDefeatedRef.current = true;
    applyQuestAction('DEFEAT_BOSS');
    celebrateTimerRef.current = 1.1;
    soundEngine.playVictory();
    setDialogue({
      speaker: 'THE SENTIENT STAIRS',
      speakerKind: 'stairs',
      text: '*creak... sigh...* Your memories are solid steel now. I surrender and return to being ordinary garden stairs. Well played, Karthikeya!',
      choices: [
        {
          label: 'View Victory Ending Summary',
          action: () => {
            setDialogue(null);
            setModal({ kind: 'victory' });
          },
        },
        {
          label: 'Inspect Resume & Contact Hub',
          action: () => {
            setDialogue(null);
            setModal({ kind: 'resume' });
          },
        },
        {
          label: 'Keep Free-Roaming the Village',
          action: () => setDialogue(null),
        },
      ],
    });
  }, [applyQuestAction]);

  // Sequential Story-Gated Interaction Handler for [E] or HUD prompt
  const handleInteract = useCallback(() => {
    soundEngine.unlock();
    if (showIntro || menuOpen || settingsOpen || modal) return;
    if (dialogue) return;

    const spot = nearbyRef.current;
    if (!spot) return;

    // Choreographed interaction turn & hand-reach gesture
    interactAnimTimerRef.current = 0.55;
    playerYawRef.current = Math.atan2(
      spot.x - playerPosRef.current.x,
      spot.z - playerPosRef.current.z
    );

    soundEngine.playMenuClick();
    markVisited(spot.id);
    const curState = storyStateRef.current;
    const profileName = data?.profile?.full_name || 'Karthikeya Ganugula';

    switch (spot.id) {
      case 'guide': {
        const res = applyQuestAction('TALK_GUIDE');
        const reply = getChapterNpcDialogue('guide', res.advanced ? res.nextState : curState, profileName);
        if (curState.chapter === 'PROLOGUE' && res.advanced) {
          setDialogue({
            speaker: reply.speaker,
            speakerKind: 'guide',
            text:
              'Oof — easy there, friend! That staircase beyond the southern bridge knocked your memories loose. Look down — your Brown Leather Oxfords are back! Head west down Market Lane and inspect any Project Studio for Chapter 1.',
            choices: [
              { label: 'Teach me combat controls', action: () => setDialogue({
                speaker: reply.speaker,
                speakerKind: 'guide',
                text: 'Press [Space] to Jump! Click [Left-Click] (or press [V]) to Toggle your matte wooden shield ON/OFF — time it right for a Golden Parry! Press [Q] to Dash and [M] to view the Village Map.',
              }) },
              { label: 'On my way west!', action: () => setDialogue(null) },
            ],
          });
        } else if (curState.chapter === 'EPILOGUE') {
          applyQuestAction('CONCLUDE_EPILOGUE');
          setDialogue({
            speaker: reply.speaker,
            speakerKind: 'guide',
            text: reply.text,
            choices: [
              {
                label: 'Open Full Profile Summary',
                action: () => {
                  setDialogue(null);
                  setModal({ kind: 'victory' });
                },
              },
              {
                label: 'Open Official Resume Hub',
                action: () => {
                  setDialogue(null);
                  setModal({ kind: 'resume' });
                },
              },
              { label: 'Continue exploring village', action: () => setDialogue(null) },
            ],
          });
        } else {
          setDialogue({
            speaker: reply.speaker,
            speakerKind: 'guide',
            text: reply.text,
            choices: [
              {
                label: 'Open Full Village Map [M]',
                action: () => {
                  setDialogue(null);
                  setModal({ kind: 'map' });
                },
              },
              { label: 'Got it!', action: () => setDialogue(null) },
            ],
          });
        }
        break;
      }

      case 'projects_vision':
      case 'projects_cyber':
      case 'projects_arcade':
      case 'projects_ecology':
      case 'projects_fullstack': {
        if (curState.chapter === 'CHAPTER_1_PROJECTS') {
          applyQuestAction('INSPECT_PROJECT');
        } else if (curState.chapter === 'PROLOGUE') {
          showToastMsg('Previewing project! Talk to Wobbleton the Guide in Town Square first for Chapter 1.');
        }
        setModal({ kind: 'projects', boothId: spot.id });
        break;
      }

      case 'townhall': {
        if (curState.chapter === 'CHAPTER_2_TOWNHALL') {
          applyQuestAction('INSPECT_TOWNHALL');
          setModal({ kind: 'townhall' });
        } else {
          const reply = getChapterNpcDialogue('townhall', curState, profileName);
          setDialogue({
            speaker: reply.speaker,
            speakerKind: 'scholar',
            text: reply.text,
            choices: [
              {
                label: reply.actionLabel || 'Open Certificate Archive',
                action: () => {
                  setDialogue(null);
                  setModal({ kind: 'townhall' });
                },
              },
              { label: 'Back', action: () => setDialogue(null) },
            ],
          });
        }
        break;
      }

      case 'runes':
      case 'academics': {
        if (curState.chapter === 'CHAPTER_3_RUNES') {
          applyQuestAction('INSPECT_RUNES');
          setModal({ kind: 'runes' });
        } else {
          const reply = getChapterNpcDialogue('runes', curState, profileName);
          setDialogue({
            speaker: reply.speaker,
            speakerKind: 'scholar',
            text: reply.text,
            choices: [
              {
                label: reply.actionLabel || 'Inspect Runestones',
                action: () => {
                  setDialogue(null);
                  setModal({ kind: 'runes' });
                },
              },
              { label: 'Back', action: () => setDialogue(null) },
            ],
          });
        }
        break;
      }

      case 'overlook':
        soundEngine.playTelescopeClick();
        telescopeResetRef.current?.();
        setTelescopeMode(true);
        showToastMsg('Spyglass active! Aim ESE toward the distant hillside pavilion — press [E] or [Esc] to exit.');
        break;

      case 'townhall_clock': {
        const now = new Date();
        const angles = calculateClockAngles(now);
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Local Time';
        soundEngine.playClockChime(angles.hours12);
        setDialogue({
          speaker: 'TOWN HALL CHIME CLOCK',
          speakerKind: 'scholar',
          text: `The brass clock mechanism chimes ${angles.formattedTime} (${tz}). Both hands and sweep second needle run live directly from your local browser time!`,
        });
        break;
      }

      case 'townhall_notice': {
        const buildsCount = data?.projects?.length ?? 0;
        const certsCount = data?.certificates?.length ?? 0;
        const cgpa = data?.profile?.current_cgpa ?? 9.13;
        setDialogue({
          speaker: 'VILLAGE CIVIC NOTICEBOARD',
          speakerKind: 'scholar',
          text: `Town Bulletin — Active Engineering Dossier: ${buildsCount} live builds in Project District, ${certsCount} verified credentials in Town Hall, and ${cgpa} CGPA recorded at Rune Stone Cove. Open-world market & scenic telescope overlook are open daily.`,
        });
        break;
      }

      case 'market_fruit':
        setDialogue({
          speaker: 'MAYA THE GREENGROCER',
          speakerKind: 'guide',
          text:
            curState.chapter === 'PROLOGUE'
              ? "Fresh apples and pears straight off Market Lane! Get fitted with Wobbleton's Oxfords back in Town Square first, then head west past my crates to see the Project Studios."
              : 'Welcome! Feel free to bump those wooden delivery crates out of your way if you are exploring Market Lane toward the Project Studios.',
        });
        break;

      case 'market_flower':
        setDialogue({
          speaker: 'FLORA THE FLOWER SELLER',
          speakerKind: 'scholar',
          text:
            getMemoryProgress(memoryStateRef.current) >= 80
              ? 'Oh my, that crisp white shirt and navy blazer look sharp with a sprig of lavender! Can you hear the garden wind chimes pointing toward the pond breeze?'
              : 'Every petal in this stand bends toward the village breeze. Watch the wind chimes and floating leaves when you are looking for your next clue!',
        });
        break;

      case 'market_bakery':
        setDialogue({
          speaker: 'MASTER CRUMB (VILLAGE BAKER)',
          speakerKind: 'guide',
          text: 'Warm rye loaves just out of the oven! The courier practically races through Market Lane every morning dropping loaves off near Town Hall.',
        });
        break;

      case 'bench_sit_w':
      case 'bench_sit_e': {
        const bx = spot.id === 'bench_sit_w' ? -3.4 : 3.4;
        const bz = -1.6;
        const yaw = spot.id === 'bench_sit_w' ? 0.35 : -0.35;
        playerBodyRef.current.x = bx;
        playerBodyRef.current.z = bz;
        playerBodyRef.current.vx = 0;
        playerBodyRef.current.vz = 0;
        playerPosRef.current.set(bx, 0, bz);
        playerYawRef.current = yaw;
        soundEngine.playBenchCreak();
        setSittingBench(true);
        break;
      }

      case 'castle_resume':
        setModal({ kind: 'resume' });
        break;

      case 'fisherman': {
        const reply = getChapterNpcDialogue('fisherman', curState, profileName);
        if (curState.chapter === 'CHAPTER_4_POND' && !curState.hasCoin && !curState.wishedAtPond) {
          applyQuestAction('GET_COIN');
          setSelectedSlot(2);
          soundEngine.playMemoryUnlock(false);
        }
        setDialogue({
          speaker: reply.speaker,
          speakerKind: 'fisherman',
          text: reply.text,
          choices:
            reply.actionType === 'OPEN_POND_SECRET'
              ? [
                  {
                    label: reply.actionLabel || 'Recall Pond Secret',
                    action: () => {
                      setDialogue(null);
                      setModal({ kind: 'pond_secret' });
                    },
                  },
                  { label: 'Close', action: () => setDialogue(null) },
                ]
              : undefined,
        });
        break;
      }

      case 'pond_ramp':
        if (curState.wishedAtPond) {
          setModal({ kind: 'pond_secret' });
        } else if (!curState.hasCoin) {
          setDialogue({
            speaker: 'TIMBER BOAT RAMP',
            speakerKind: 'self',
            text:
              curState.chapter === 'CHAPTER_4_POND'
                ? 'Talk to Captain Stump on the carved oak stump beside you first so he hands you the brass Wishing Coin!'
                : 'A weathered timber boat ramp dipping smoothly into the duck pond. Return here in Chapter 4 after unlocking Rune Stone Cove.',
          });
        } else {
          throwTimerRef.current = 0.5;
          soundEngine.playCoinToss();
          coinThrowTriggerRef.current?.();
          window.setTimeout(() => {
            applyQuestAction('TOSS_COIN');
            setModal({ kind: 'pond_secret' });
          }, 1150);
        }
        break;

      case 'stairs_boss':
        if (bossDefeatedRef.current) {
          setDialogue({
            speaker: 'HARMLESS GARDEN STAIRS',
            speakerKind: 'stairs',
            text: '...Just seven ordinary, daisy-framed wooden steps soaking in the afternoon sun.',
            choices: [
              {
                label: 'Open Victory Summary',
                action: () => {
                  setDialogue(null);
                  setModal({ kind: 'victory' });
                },
              },
              { label: 'Nice stairs!', action: () => setDialogue(null) },
            ],
          });
        } else if (bossActiveRef.current) {
          break;
        } else if (getMemoryProgress(memoryStateRef.current) < 100) {
          setDialogue({
            speaker: 'MYSTERIOUS WOODEN STAIRS',
            speakerKind: 'stairs',
            text:
              'Seven quiet oak steps standing in the southern orchard beyond the stone bridge. Complete all 5 Memory Chapters first for full narrative clarity — or challenge the Stairs right now!',
            choices: [
              {
                label: 'Challenge the Stairs Now Anyway!',
                action: () => {
                  setDialogue(null);
                  setHp(5);
                  setBossHp(7);
                  bossHpRef.current = 7;
                  setBossActive(true);
                  bossActiveRef.current = true;
                  bossAttackTimerRef.current = 1.05;
                  setSelectedSlot(1);
                  soundEngine.playBossAwaken();
                  showToastMsg('BOSS AWAKENED! Left-Click (or V) to Toggle Shield & Parry!');
                },
              },
              {
                label: 'Quick-Resolve Encounter (Recruiter Bypass)',
                action: () => handleBypassBoss(),
              },
              { label: 'Gather More Memories First', action: () => setDialogue(null) },
            ],
          });
        } else {
          setDialogue({
            speaker: 'THE SENTIENT STAIRS',
            speakerKind: 'stairs',
            text:
              '*RUMBLE!!* You recovered every single memory — crisp shirt, navy blazer, Oxfords, 9.13 CGPA, and every project build?! EN GARDE!',
            choices: [
              {
                label: 'Raise Wooden Shield & Fight!',
                action: () => {
                  setDialogue(null);
                  setHp(5);
                  setBossHp(7);
                  bossHpRef.current = 7;
                  setBossActive(true);
                  bossActiveRef.current = true;
                  bossAttackTimerRef.current = 0.95;
                  setSelectedSlot(1);
                  soundEngine.playBossAwaken();
                  showToastMsg('Left-Click / [V] to Toggle Shield • [Space] to Jump • [Q] to Dash!');
                },
              },
              {
                label: 'Quick-Resolve Encounter',
                action: () => handleBypassBoss(),
              },
            ],
          });
        }
        break;
    }
  }, [
    showIntro,
    menuOpen,
    settingsOpen,
    modal,
    dialogue,
    data?.profile?.full_name,
    markVisited,
    applyQuestAction,
    handleBypassBoss,
    showToastMsg,
  ]);

  const handleSelectSlot = useCallback((slot: HotbarSlotId) => {
    soundEngine.unlock();
    soundEngine.playMenuClick();
    setSelectedSlot(slot);
    if (slot === 1) handleToggleShield();
    if (slot === 3) setModal({ kind: 'townhall' });
    if (slot === 4) setModal({ kind: 'runes' });
    if (slot === 5) setModal({ kind: 'map' });
    if (slot === 6) setModal({ kind: 'resume' });
  }, [handleToggleShield]);

  useEffect(() => {
    handleToggleShieldRef.current = handleToggleShield;
    handleTriggerJumpRef.current = handleTriggerJump;
    handleInteractRef.current = handleInteract;
    triggerDashRef.current = triggerDash;
  }, [handleToggleShield, handleTriggerJump, handleInteract, triggerDash]);

  // Keyboard Listeners (WASD, Arrows, Shift, Q Dash, Space Jump, Left-Click/V Shield Toggle, C Camera Lock, E Interact, Esc, 1-6)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      keysRef.current.add(e.code);

      if (showIntro || settingsOpen) return;

      const binds = accessibilityRef.current.keybinds;

      if (e.code === 'Escape') {
        if (telescopeModeRef.current) {
          setTelescopeMode(false);
          soundEngine.playTelescopeClick();
          return;
        }
        if (sittingBenchRef.current) {
          setSittingBench(false);
          return;
        }
        if (dialogue) {
          setDialogue(null);
        } else if (modal) {
          setModal(null);
        } else {
          soundEngine.playMenuClick();
          setMenuOpen((m) => !m);
        }
        return;
      }

      if (dialogue || modal || menuOpen) return;

      if (telescopeModeRef.current) {
        if (e.code === binds.interact || e.code === 'KeyE') {
          e.preventDefault();
          soundEngine.playTelescopeClick();
          setTelescopeMode(false);
        }
        return;
      }

      if (sittingBenchRef.current) {
        if (
          e.code === binds.interact ||
          e.code === binds.jump ||
          e.code === 'Space' ||
          e.code === 'KeyW' ||
          e.code === 'KeyS'
        ) {
          e.preventDefault();
          setSittingBench(false);
        }
        return;
      }

      if (e.code === binds.sprint && accessibilityRef.current.toggleSprint && !e.repeat) {
        toggleSprintLatchedRef.current = !toggleSprintLatchedRef.current;
      } else if (e.code === binds.interact) {
        e.preventDefault();
        handleInteract();
      } else if (e.code === binds.jump || e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) handleTriggerJump();
      } else if (e.code === binds.shieldAlt) {
        e.preventDefault();
        if (!e.repeat) handleToggleShield();
      } else if (e.code === binds.lockCamera) {
        e.preventDefault();
        if (!e.repeat) handleToggleCameraLock();
      } else if (e.code === binds.map) {
        e.preventDefault();
        soundEngine.playMenuClick();
        setModal((m) => (m?.kind === 'map' ? null : { kind: 'map' }));
      } else if (e.code === binds.dash) {
        e.preventDefault();
        triggerDash();
      } else if (e.key >= '1' && e.key <= '6') {
        handleSelectSlot(Number(e.key) as HotbarSlotId);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onContextMenu = (e: MouseEvent) => {
      if (!pausedRef.current) e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('contextmenu', onContextMenu);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('contextmenu', onContextMenu);
    };
  }, [
    showIntro,
    settingsOpen,
    dialogue,
    modal,
    menuOpen,
    handleInteract,
    handleTriggerJump,
    handleToggleShield,
    handleToggleCameraLock,
    triggerDash,
    handleSelectSlot,
  ]);

  // Three.js Scene & 60FPS Game Loop
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(ART_PALETTE.skyHorizon);
    scene.fog = new THREE.FogExp2(ART_PALETTE.fogColor, 0.0046);

    const bank = createMaterialBank();

    const camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.35,
      200
    );
    camera.position.set(0, 4.4, 15.0);

    const initialQual = getQualityProfileConfig(
      accessibilityRef.current.qualityPreset,
      accessibilityRef.current.reducedMotion
    );
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, initialQual.maxPixelRatio));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    container.appendChild(renderer.domElement);
    canvasDomRef.current = renderer.domElement;

    // Controlled selective post-processing (warm glow on runes & lamps without neon bloat)
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      0.22,
      0.35,
      0.92
    );
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    let activeQuality = initialQual;

    const hemi = new THREE.HemisphereLight(ART_PALETTE.hemiSky, ART_PALETTE.hemiGround, 0.88);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(ART_PALETTE.sunLight, 1.78);
    sun.position.set(24, 34, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(initialQual.shadowMapSize, initialQual.shadowMapSize);
    sun.shadow.camera.left = -38;
    sun.shadow.camera.right = 38;
    sun.shadow.camera.top = 38;
    sun.shadow.camera.bottom = -38;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 96;
    sun.shadow.bias = -0.0005;
    scene.add(sun);
    scene.add(sun.target);

    qualityApplyRef.current = (cfg) => {
      activeQuality = cfg;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, cfg.maxPixelRatio));
      renderer.setSize(container.clientWidth, container.clientHeight);
      composer.setSize(container.clientWidth, container.clientHeight);
      if (sun.shadow.mapSize.width !== cfg.shadowMapSize) {
        sun.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      bloomPass.strength = 0.22 * accessibilityRef.current.flashIntensity;
    };

    sharedPhysicsWorld.dynamicProps = [];
    const skyAtmos = createSkyAndAtmosphere(scene, bank, sun);
    const windAndGuide = createWindAndWayfindingSystem(scene);
    const world = buildCozyWorld(scene, bank);
    worldSyncBeaconRef.current = () => {
      const activeIds = CHAPTER_META[storyStateRef.current.chapter].targetInteractableIds;
      world.setVisitedZones(visitedRef.current, bossDefeatedRef.current, activeIds);
    };
    worldSyncBeaconRef.current();
    worldSyncProjectsRef.current = () => {
      if (projectsRef.current.length > 0) {
        world.syncProjects(projectsRef.current);
      }
    };
    worldSyncProjectsRef.current();
    worldSyncPortraitRef.current = () => {
      world.syncProfilePortrait(customizationRef.current, profileNameRef.current);
    };
    worldSyncPortraitRef.current();

    const cameraCtrl = createCameraController();
    cameraCtrl.state.zoomDist = accessibilityRef.current.cameraDistance;
    cameraDistanceSyncRef.current = (dist) => {
      cameraCtrl.state.zoomDist = dist;
    };
    telescopeResetRef.current = cameraCtrl.resetTelescopeAim;

    // Pointer-lock capture + Left-Click Shield Toggle (never conflicts with focusing click!)
    const domEl = renderer.domElement;
    const onCanvasMouseDown = (e: MouseEvent) => {
      soundEngine.unlock();
      if (e.button === 0 && !dialogueOpenRef.current && !pausedRef.current) {
        if (document.pointerLockElement === domEl) {
          // Camera is already focused -> Left-Click cleanly toggles shield ON/OFF
          handleToggleShieldRef.current();
        } else {
          // Initial canvas click focuses pointer-lock without accidentally toggling shield
          cameraCtrl.setDragging(true, e.clientX, e.clientY);
          void domEl.requestPointerLock?.();
        }
      } else if (e.button === 2 && !dialogueOpenRef.current && !pausedRef.current && document.pointerLockElement !== domEl) {
        cameraCtrl.setDragging(true, e.clientX, e.clientY);
      } else if (e.button === 0 && telescopeModeRef.current) {
        cameraCtrl.setDragging(true, e.clientX, e.clientY);
      }
    };
    const onWindowMouseUp = () => {
      cameraCtrl.setDragging(false);
    };
    const onWindowMouseMove = (e: MouseEvent) => {
      const mode: CameraMode = telescopeModeRef.current
        ? 'telescope'
        : bossActiveRef.current && !bossDefeatedRef.current
          ? 'boss'
          : dialogueOpenRef.current
            ? 'dialogue'
            : 'gameplay';
      const sens = accessibilityRef.current.mouseSensitivity;
      const invY = accessibilityRef.current.invertY;
      if (document.pointerLockElement === domEl) {
        cameraCtrl.addLookDelta(e.movementX, e.movementY, mode, 0.0024 * sens, invY);
      } else {
        cameraCtrl.onDragMove(e.clientX, e.clientY, mode, sens, invY);
      }
    };
    const onCanvasWheel = (e: WheelEvent) => {
      if (pausedRef.current && !telescopeModeRef.current) return;
      e.preventDefault();
      cameraCtrl.addZoomDelta(e.deltaY);
    };
    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === domEl;
      cameraCtrl.state.pointerLocked = locked;
      setPointerLocked(locked);
    };
    domEl.addEventListener('mousedown', onCanvasMouseDown);
    domEl.addEventListener('wheel', onCanvasWheel, { passive: false });
    window.addEventListener('mouseup', onWindowMouseUp);
    window.addEventListener('mousemove', onWindowMouseMove);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    const playerRig = createVaperCharacterRig();
    playerRig.root.position.copy(playerPosRef.current);
    scene.add(playerRig.root);

    const stairsRig = createStairsBossRig(bank);
    stairsRig.root.position.set(0, 0, 42.0);
    scene.add(stairsRig.root);
    world.solidOccluders.push(stairsRig.root);

    const healOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshBasicMaterial({ color: 0xd94b3b })
    );
    healOrb.visible = false;
    scene.add(healOrb);
    healOrbTriggerRef.current = () => {
      if (!healOrb.visible) {
        healOrb.position.set((Math.random() - 0.5) * 6, 0.7, 35.0);
        healOrb.visible = true;
      }
    };

    const dusts: DustParticle[] = [];
    const dustGeo = new THREE.SphereGeometry(0.16, 7, 7);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xf7efe0,
      transparent: true,
      opacity: 0.72,
    });
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffe46b,
      transparent: true,
      opacity: 0.9,
    });
    let dustCooldown = 0;
    let stepCooldown = 0;
    let radarTimer = 0;
    let routeTimer = 0;
    let cachedRoute = computeNavigationRoute(
      playerBodyRef.current.x,
      playerBodyRef.current.z,
      storyStateRef.current
    );

    const projectiles: ActiveProjectile[] = [];
    let flyingCoin: FlyingCoinAnim | null = null;
    let awakeningBlend = 0;

    coinThrowTriggerRef.current = () => {
      const coinMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.07, 16),
        bank.metal(ART_PALETTE.antiqueBrass, true)
      );
      coinMesh.rotation.x = Math.PI / 2;
      const start = playerPosRef.current.clone().add(new THREE.Vector3(0, 1.35, 0));
      const end = new THREE.Vector3(37.5, 0.2, 7.8);
      coinMesh.position.copy(start);
      scene.add(coinMesh);
      flyingCoin = {
        mesh: coinMesh,
        t: 0,
        duration: 0.9,
        start,
        end,
      };
    };

    const spawnParrySparks = (at: THREE.Vector3) => {
      for (let i = 0; i < 10; i++) {
        const sm = new THREE.Mesh(dustGeo, sparkMat.clone());
        sm.position.copy(at).add(new THREE.Vector3(0, 0.9, 0));
        scene.add(sm);
        dusts.push({
          mesh: sm,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 6.5,
            2 + Math.random() * 4,
            (Math.random() - 0.5) * 6.5
          ),
          life: 0.4,
          maxLife: 0.4,
        });
      }
    };

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
      composer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);
    requestAnimationFrame(onResize);

    let last = performance.now();
    let raf = 0;
    let perfAccumTime = 0;
    let perfFrames = 0;

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      playerRig.applyMemoryState(memoryStateRef.current);

      const paused = pausedRef.current;

      // Cooldowns & timers
      if (dashCooldownRef.current > 0) {
        dashCooldownRef.current = Math.max(0, dashCooldownRef.current - dt);
        if (dashCooldownRef.current === 0) setDashReady(true);
      }
      if (dashTimerRef.current > 0) dashTimerRef.current = Math.max(0, dashTimerRef.current - dt);
      if (celebrateTimerRef.current > 0) celebrateTimerRef.current = Math.max(0, celebrateTimerRef.current - dt);
      if (throwTimerRef.current > 0) throwTimerRef.current = Math.max(0, throwTimerRef.current - dt);
      if (parryFlashRef.current > 0) parryFlashRef.current = Math.max(0, parryFlashRef.current - dt);
      if (interactAnimTimerRef.current > 0) {
        interactAnimTimerRef.current = Math.max(0, interactAnimTimerRef.current - dt);
      }

      // 1. Camera-Relative Movement, Gamepad, Jump, Shield & Capsule Physics
      if (Math.abs(touchLookRef.current.dx) > 0.01 || Math.abs(touchLookRef.current.dy) > 0.01) {
        cameraCtrl.addLookDelta(
          touchLookRef.current.dx * 14,
          touchLookRef.current.dy * 10,
          'gameplay',
          0.0024 * accessibilityRef.current.mouseSensitivity,
          accessibilityRef.current.invertY
        );
      }

      let rawMoveX = 0;
      let rawMoveZ = 0;
      const keys = keysRef.current;
      if (!paused) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) rawMoveZ -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) rawMoveZ += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) rawMoveX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) rawMoveX += 1;
        rawMoveX += touchDirRef.current.x;
        rawMoveZ += touchDirRef.current.z;

        // Gamepad polling (left stick move, right stick camera look, A=Jump, X=Shield toggle, Y=Interact, B=Dash)
        const gp = navigator.getGamepads?.()[0];
        if (gp) {
          if (Math.abs(gp.axes[0] ?? 0) > 0.16) rawMoveX += gp.axes[0]!;
          if (Math.abs(gp.axes[1] ?? 0) > 0.16) rawMoveZ += gp.axes[1]!;
          if (Math.abs(gp.axes[2] ?? 0) > 0.16 || Math.abs(gp.axes[3] ?? 0) > 0.16) {
            cameraCtrl.addLookDelta(
              (gp.axes[2] ?? 0) * 9,
              (gp.axes[3] ?? 0) * 7,
              'gameplay',
              0.0024 * accessibilityRef.current.mouseSensitivity,
              accessibilityRef.current.invertY
            );
          }
          const curBtns = gp.buttons.map((b) => b.pressed);
          const prevBtns = gamepadPrevButtonsRef.current;
          if (curBtns[0] && !prevBtns[0]) handleTriggerJumpRef.current();
          if (curBtns[2] && !prevBtns[2]) handleToggleShieldRef.current();
          if (curBtns[3] && !prevBtns[3]) handleInteractRef.current();
          if (curBtns[1] && !prevBtns[1]) triggerDashRef.current();
          gamepadPrevButtonsRef.current = curBtns;
        }
      }

      const relMove = cameraCtrl.getCameraRelativeMoveVector(rawMoveX, rawMoveZ);
      const inputLen = Math.hypot(relMove.x, relMove.z);
      const sprintKeyHeld =
        keys.has(accessibilityRef.current.keybinds.sprint) ||
        keys.has('ShiftLeft') ||
        keys.has('ShiftRight');
      const sprinting =
        (accessibilityRef.current.toggleSprint ? toggleSprintLatchedRef.current : sprintKeyHeld) &&
        inputLen > 0.05;
      const isShieldUp = !paused && shieldControlRef.current.active;
      const targetMaxSpeed = paused ? 0 : isShieldUp ? 4.2 : sprinting ? 12.2 : 7.6;

      const body = playerBodyRef.current;
      const pos = playerPosRef.current;
      const vel = playerVelRef.current;

      // Sync navigation route & objective-aware wind at ~6Hz
      routeTimer -= dt;
      if (routeTimer <= 0) {
        routeTimer = 0.16;
        cachedRoute = computeNavigationRoute(body.x, body.z, storyStateRef.current);
      }
      const timeSec = now * 0.001;
      const wind = windAndGuide.getSampledWind(body.x, body.z, timeSec);

      propBumpSoundCooldownRef.current = Math.max(0, propBumpSoundCooldownRef.current - dt);
      if (!paused) {
        const isDashing = dashTimerRef.current > 0;
        if (isDashing) {
          body.vx = vel.x;
          body.vz = vel.z;
        }
        const jumpEvt = stepJumpState(jumpStateRef.current, body, dt);
        if (jumpEvt.jumped) {
          soundEngine.playJump();
          for (let j = 0; j < 4; j++) {
            const jm = new THREE.Mesh(dustGeo, dustMat.clone());
            jm.position.set(body.x + (Math.random() - 0.5) * 0.3, body.y + 0.1, body.z + (Math.random() - 0.5) * 0.3);
            scene.add(jm);
            dusts.push({
              mesh: jm,
              vel: new THREE.Vector3((Math.random() - 0.5) * 1.6, 0.7, (Math.random() - 0.5) * 1.6),
              life: 0.35,
              maxLife: 0.35,
            });
          }
        }
        sharedPhysicsWorld.step(
          dt,
          body,
          relMove.x * targetMaxSpeed,
          relMove.z * targetMaxSpeed,
          isDashing,
          wind.vx,
          wind.vz,
          () => {
            if (propBumpSoundCooldownRef.current <= 0) {
              soundEngine.playPropBump(1);
              propBumpSoundCooldownRef.current = 0.25;
            }
          }
        );
        if (jumpEvt.landed) {
          soundEngine.playLand(body.surface);
          for (let j = 0; j < 5; j++) {
            const lm = new THREE.Mesh(dustGeo, dustMat.clone());
            lm.position.set(body.x + (Math.random() - 0.5) * 0.4, body.y + 0.08, body.z + (Math.random() - 0.5) * 0.4);
            scene.add(lm);
            dusts.push({
              mesh: lm,
              vel: new THREE.Vector3((Math.random() - 0.5) * 2.1, 0.5, (Math.random() - 0.5) * 2.1),
              life: 0.4,
              maxLife: 0.4,
            });
          }
        }
      }
      pos.set(body.x, body.y, body.z);
      vel.set(body.vx, body.vy, body.vz);
      const speed = Math.hypot(body.vx, body.vz);

      let bankTilt = 0;
      if (speed > 0.35 && !paused) {
        const targetYaw = Math.atan2(vel.x, vel.z);
        const turnDelta = angleDiff(playerYawRef.current, targetYaw);
        bankTilt = THREE.MathUtils.clamp(-turnDelta * 0.35, -0.26, 0.26);
        playerYawRef.current = lerpAngle(playerYawRef.current, targetYaw, 1 - Math.exp(-14 * dt));
      } else if (bossActiveRef.current && !bossDefeatedRef.current) {
        playerYawRef.current = lerpAngle(playerYawRef.current, 0, 1 - Math.exp(-8 * dt));
      }

      playerRig.root.position.copy(pos);
      playerRig.root.rotation.y = playerYawRef.current;

      if (hitFlashTimerRef.current > 0) {
        hitFlashTimerRef.current = Math.max(0, hitFlashTimerRef.current - dt);
        if (accessibilityRef.current.cameraShake && !accessibilityRef.current.reducedMotion) {
          playerRig.root.position.x += Math.sin(now * 0.06) * 0.08 * accessibilityRef.current.flashIntensity;
        }
      }

      playerRig.updateAnimation(
        dt,
        speed,
        sprinting,
        isShieldUp,
        parryFlashRef.current,
        bankTilt,
        dashTimerRef.current,
        celebrateTimerRef.current,
        throwTimerRef.current,
        sittingBenchRef.current,
        !body.grounded,
        body.vy,
        jumpStateRef.current.landTimer,
        interactAnimTimerRef.current
      );

      // 2. Footsteps & Dust Particles
      stepCooldown = Math.max(0, stepCooldown - dt);
      dustCooldown = Math.max(0, dustCooldown - dt);
      if ((speed > 1.4 || dashTimerRef.current > 0) && !paused && playerBodyRef.current.grounded) {
        if (stepCooldown <= 0 && dashTimerRef.current <= 0) {
          soundEngine.playFootstep(sprinting, playerBodyRef.current.surface);
          stepCooldown = sprinting ? 0.21 : 0.31;
        }
        if (dustCooldown <= 0) {
          const dm = new THREE.Mesh(dustGeo, dustMat.clone());
          dm.position.set(
            pos.x + (Math.random() - 0.5) * 0.35,
            0.14,
            pos.z + (Math.random() - 0.5) * 0.35
          );
          scene.add(dm);
          dusts.push({
            mesh: dm,
            vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.9, (Math.random() - 0.5) * 0.8),
            life: 0.45,
            maxLife: 0.45,
          });
          dustCooldown = dashTimerRef.current > 0 ? 0.025 : sprinting ? 0.055 : 0.12;
        }
      }

      for (let i = dusts.length - 1; i >= 0; i--) {
        const d = dusts[i]!;
        d.life -= dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        const s = Math.max(0.01, d.life / d.maxLife);
        d.mesh.scale.setScalar(s);
        (d.mesh.material as THREE.MeshBasicMaterial).opacity = s * 0.65;
        if (d.life <= 0) {
          scene.remove(d.mesh);
          dusts.splice(i, 1);
        }
      }

      // 3. Flying Wishing Coin Animation
      if (flyingCoin) {
        flyingCoin.t += dt;
        const p = Math.min(1, flyingCoin.t / flyingCoin.duration);
        flyingCoin.mesh.position.lerpVectors(flyingCoin.start, flyingCoin.end, p);
        flyingCoin.mesh.position.y += Math.sin(p * Math.PI) * 3.6;
        flyingCoin.mesh.rotation.y += dt * 16;
        flyingCoin.mesh.rotation.z += dt * 9;
        if (p >= 1) {
          scene.remove(flyingCoin.mesh);
          flyingCoin = null;
          world.triggerPondSplash();
          soundEngine.playWaterSplash();
        }
      }

      // Heart recovery orb pickup during boss fight
      if (healOrb.visible) {
        healOrb.rotation.y += dt * 2.5;
        healOrb.position.y = 0.65 + Math.sin(now * 0.005) * 0.15;
        if (Math.hypot(pos.x - healOrb.position.x, pos.z - healOrb.position.z) < 1.1) {
          healOrb.visible = false;
          setHp((c) => Math.min(maxHp, c + 2));
          soundEngine.playHealHeart();
          showToastMsg('+2 HP Restored!');
        }
      }

      // 4. Sentient Stairs Multi-Phase Boss Fight
      const targetBlend =
        bossActiveRef.current && !bossDefeatedRef.current
          ? Math.max(0.28, bossHpRef.current / 7)
          : 0;
      awakeningBlend = THREE.MathUtils.lerp(awakeningBlend, targetBlend, 1 - Math.exp(-3.5 * dt));
      stairsRig.setAwakeningBlend(awakeningBlend);
      stairsRig.setStepsRemaining(bossDefeatedRef.current ? 7 : Math.max(1, bossHpRef.current));

      if (bossActiveRef.current && !bossDefeatedRef.current && !paused) {
        bossAttackTimerRef.current -= dt;
        const tele = bossAttackTimerRef.current < 0.36 ? 1 - bossAttackTimerRef.current / 0.36 : 0;
        stairsRig.setTelegraph(tele);
        if (tele > 0.1 && !bossTelegraphPlayedRef.current) {
          bossTelegraphPlayedRef.current = true;
          soundEngine.playBossTelegraph();
        }

        if (bossAttackTimerRef.current <= 0) {
          bossTelegraphPlayedRef.current = false;
          bossAttackTimerRef.current = bossHpRef.current <= 2 ? 1.15 : bossHpRef.current <= 4 ? 1.32 : 1.5;

          const origin = new THREE.Vector3((Math.random() - 0.5) * 1.1, 1.32, 39.8);
          const baseDir = pos.clone().add(new THREE.Vector3(0, 0.85, 0)).sub(origin).normalize();

          const angles =
            bossHpRef.current <= 1
              ? [-0.26, 0, 0.26]
              : bossHpRef.current <= 4
                ? [-0.18, 0.18]
                : [0];

          for (const ang of angles) {
            const dVec = baseDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang);
            const projMesh = createStairBlockProjectile(bank, true, bossHpRef.current <= 2);
            projMesh.position.copy(origin);
            scene.add(projMesh);
            projectiles.push({
              mesh: projMesh,
              pos: origin.clone(),
              vel: dVec.multiplyScalar(bossHpRef.current <= 2 ? 11.8 : 10.6),
              reflected: false,
              life: 4.5,
            });
          }
        }
      } else {
        stairsRig.setTelegraph(0);
      }

      stairsRig.update(dt, bossActiveRef.current, bossDefeatedRef.current);

      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i]!;
        pr.life -= dt;
        pr.pos.addScaledVector(pr.vel, dt);
        pr.mesh.position.copy(pr.pos);
        pr.mesh.rotation.x += dt * 7;
        pr.mesh.rotation.y += dt * 5;

        if (!pr.reflected) {
          const distToPlayer = Math.hypot(pr.pos.x - pos.x, pr.pos.z - pos.z);
          if (distToPlayer < 1.18) {
            if (dashTimerRef.current > 0) {
              // Dashed cleanly through projectiles with i-frames!
              continue;
            }
            if (isShieldUp) {
              const defense = evaluateShieldDefense(shieldControlRef.current, now);
              shieldControlRef.current = defense.nextState;
              pr.reflected = true;
              parryFlashRef.current = 0.28 * accessibilityRef.current.flashIntensity;
              const isPerfect = defense.perfect;
              soundEngine.playShieldParry(isPerfect);
              soundEngine.emitCaption(isPerfect ? 'Perfect Parry!' : 'Shield Deflected Block');
              spawnParrySparks(pos);
              if (isPerfect) showToastMsg('PERFECT PARRY!!');
              const stairTarget = new THREE.Vector3(0, 1.3, 41.8);
              pr.vel
                .copy(stairTarget.sub(pr.pos).normalize().multiplyScalar(isPerfect ? 22 : 18));
              pr.life = 2.5;
            } else {
              soundEngine.playPlayerHit();
              hitFlashTimerRef.current = 0.35;
              setHp((curr) => {
                const nxt = curr <= 1 ? 5 : curr - 1;
                if (nxt <= 2) healOrbTriggerRef.current?.();
                return nxt;
              });
              scene.remove(pr.mesh);
              projectiles.splice(i, 1);
              continue;
            }
          }
        } else {
          const distToStairs = Math.hypot(pr.pos.x - 0, pr.pos.z - 41.6);
          if (distToStairs < 2.2) {
            scene.remove(pr.mesh);
            projectiles.splice(i, 1);
            soundEngine.playStairCrack();

            const nextHp = Math.max(0, bossHpRef.current - 1);
            stairsRig.triggerHitShake(nextHp);
            bossHpRef.current = nextHp;
            setBossHp(nextHp);
            if (nextHp <= 0) {
              for (const left of projectiles) scene.remove(left.mesh);
              projectiles.length = 0;
              healOrb.visible = false;
              handleBypassBoss();
              break;
            }
            continue;
          }
        }

        if (pr.life <= 0) {
          scene.remove(pr.mesh);
          projectiles.splice(i, 1);
        }
      }

      // 5. Sky Atmosphere, Objective-Aware Wind Particles & Living Village Life
      const realNow = new Date();
      skyAtmos.update(dt, timeSec, realNow, pos, wind.vx, wind.vz);
      windAndGuide.update(dt, timeSec, pos, cachedRoute);

      world.update(
        dt,
        pos,
        dialogueOpenRef.current,
        wind.vx,
        wind.vz,
        realNow,
        { yaw: cameraCtrl.state.telescopeYaw, pitch: cameraCtrl.state.telescopePitch },
        () => soundEngine.playDuckQuack(),
        () => soundEngine.playHenCluck(),
        () => soundEngine.playBikeBell(),
        () => soundEngine.playBirdChirp(),
        () => soundEngine.playWindChime(),
        activeQuality.npcFullDetailRadius
      );

      // 6. Nearby Interactable Detection
      let closest: InteractablePoint | null = null;
      let bestDist = Infinity;
      for (const item of INTERACTABLES) {
        const d = Math.hypot(pos.x - item.x, pos.z - item.z);
        if (d < item.radius && d < bestDist) {
          bestDist = d;
          closest = item;
        }
      }
      if (nearbyRef.current?.id !== closest?.id) {
        nearbyRef.current = closest;
        setNearbyInteractable(closest);
      }

      // 7. Throttled Minimap Pos + Nav Route Sync + District Discovery (~12 Hz)
      radarTimer += dt;
      if (radarTimer > 0.085) {
        radarTimer = 0;
        setPlayerMapPos({ x: pos.x, z: pos.z, yaw: playerYawRef.current });
        setRoutePoints(cachedRoute.points);

        for (const reg of DISTRICT_REGIONS) {
          if (
            Math.hypot(pos.x - reg.x, pos.z - reg.z) <= reg.radius &&
            !storyStateRef.current.discoveredLocations.includes(reg.id)
          ) {
            const updated = discoverDistrict(storyStateRef.current, reg.id);
            storyStateRef.current = updated;
            setStoryState(updated);
            showToastMsg(`Discovered ${reg.label}!`);
            break;
          }
        }
      }

      // 8. Controllable Third-Person Mouse Camera (Gameplay / Boss / Dialogue / Telescope)
      const camMode: CameraMode = telescopeModeRef.current
        ? 'telescope'
        : bossActiveRef.current && !bossDefeatedRef.current
          ? 'boss'
          : dialogueOpenRef.current
            ? 'dialogue'
            : 'gameplay';
      cameraCtrl.updateCamera(
        dt,
        camera,
        pos,
        vel,
        camMode,
        world.solidOccluders,
        world.foliageOccluders,
        world.telescopeEyepiecePos
      );

      if (activeQuality.enableBloom) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (accessibilityRef.current.showPerfOverlay) {
        perfAccumTime += dt;
        perfFrames++;
        if (perfAccumTime >= 0.5) {
          setPerfMetrics({
            fps: Math.round(perfFrames / perfAccumTime),
            calls: renderer.info.render.calls,
            tris: renderer.info.render.triangles,
            quality: accessibilityRef.current.qualityPreset,
          });
          perfAccumTime = 0;
          perfFrames = 0;
        }
      }

      raf = requestAnimationFrame(animate);
    };

    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      domEl.removeEventListener('mousedown', onCanvasMouseDown);
      domEl.removeEventListener('wheel', onCanvasWheel);
      window.removeEventListener('mouseup', onWindowMouseUp);
      window.removeEventListener('mousemove', onWindowMouseMove);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      if (document.pointerLockElement === domEl) document.exitPointerLock?.();
      canvasDomRef.current = null;
      composer.dispose();
      sharedPhysicsWorld.dynamicProps = [];
      skyAtmos.dispose();
      world.dispose();
      bank.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [handleBypassBoss, showToastMsg]);

  const rootClasses = [
    'rpg-viewport-root',
    accessibility.highContrast ? 'rpg-hc' : '',
    accessibility.textScale === 'large' ? 'rpg-large-text' : '',
    accessibility.reducedMotion ? 'rpg-reduced-motion' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rootClasses}>
      <div ref={mountRef} className="rpg-canvas-mount" />

      {toast && !showIntro && <div className="rpg-toast">✦ {toast}</div>}

      {!showIntro && (
        <GameHud
          hp={hp}
          maxHp={maxHp}
          storyChapter={storyState.chapter}
          memoryPct={memoryPct}
          memoryState={memoryState}
          playerMapPos={playerMapPos}
          routePoints={routePoints}
          pointerLocked={pointerLocked}
          telescopeMode={telescopeMode}
          onExitTelescope={() => {
            soundEngine.playTelescopeClick();
            setTelescopeMode(false);
          }}
          sittingBench={sittingBench}
          onStandUp={() => setSittingBench(false)}
          onTouchLook={(dx, dy) => {
            touchLookRef.current.dx = dx;
            touchLookRef.current.dy = dy;
          }}
          visitedZones={visitedZones}
          dashReady={dashReady}
          hasCoin={hasCoin}
          coinThrown={coinThrown}
          selectedSlot={selectedSlot}
          onSelectSlot={handleSelectSlot}
          shieldActive={shieldActive}
          onToggleShield={handleToggleShield}
          onToggleCameraLock={handleToggleCameraLock}
          onOpenSettings={() => {
            soundEngine.playMenuClick();
            setSettingsOpen(true);
          }}
          audioCaption={accessibility.captionsEnabled ? audioCaption : null}
          perfMetrics={accessibility.showPerfOverlay ? perfMetrics : null}
          uiScale={accessibility.uiScale}
          bossActive={bossActive}
          bossHp={bossHp}
          bossDefeated={bossDefeated}
          onBypassBoss={handleBypassBoss}
          nearbyInteractable={nearbyInteractable}
          onInteract={handleInteract}
          onJump={handleTriggerJump}
          onDash={triggerDash}
          onOpenMenu={() => {
            soundEngine.playMenuClick();
            setMenuOpen(true);
          }}
          onOpenResume={() => {
            soundEngine.playMenuClick();
            setModal({ kind: 'resume' });
          }}
          onOpenVictory={() => {
            soundEngine.playMenuClick();
            setModal({ kind: 'victory' });
          }}
          muted={muted}
          onToggleMute={handleToggleMute}
          onTouchMove={(dx, dz) => {
            touchDirRef.current.x = dx;
            touchDirRef.current.z = dz;
          }}
        />
      )}

      {dialogue && !showIntro && (
        <RpgDialogueBox dialogue={dialogue} onClose={() => setDialogue(null)} />
      )}

      {menuOpen && !showIntro && (
        <SignpostMenuModal
          muted={muted}
          onToggleMute={handleToggleMute}
          onClose={() => setMenuOpen(false)}
          onFastTravel={handleFastTravel}
          onReplayCutscene={() => setStoryState((prev) => ({ ...prev, introSeen: false }))}
          onResetProgress={handleResetProgress}
          onOpenResume={() => setModal({ kind: 'resume' })}
          onOpenAccessibility={() => setSettingsOpen(true)}
        />
      )}

      {settingsOpen && !showIntro && (
        <AccessibilityModal
          settings={accessibility}
          onChange={setAccessibility}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {modal && !showIntro && (
        <PortfolioContentModal
          modal={modal}
          data={data}
          loading={loading}
          error={error}
          storyState={storyState}
          playerMapPos={playerMapPos}
          routePoints={routePoints}
          onClose={() => setModal(null)}
          onFastTravel={handleFastTravel}
        />
      )}

      {showIntro && (
        <IntroCutscene
          onComplete={() => {
            setStoryState((prev) => ({ ...prev, introSeen: true }));
            soundEngine.unlock();
            showToastMsg('Prologue: Talk to Wobbleton the Town Guide in Town Square!');
          }}
        />
      )}
    </div>
  );
};

export default V3_3App;
