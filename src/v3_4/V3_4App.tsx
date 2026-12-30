import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { usePortfolioData } from '../lib/usePortfolioData';
import type { PortfolioDataResponse } from '../lib/types';
import {
  readLoaderThemeCache,
  resolveLoaderFlexAlignment,
  resolveLoaderFontFamily,
  type LoaderNumberFont,
  type LoaderNumberPosition,
} from '../components/PortfolioLoaderScreen';
import { CLOUD_TEXTURE_URLS, SEASON_BACKGROUND_URLS } from './world/waterVfxSpritesheet';
import { soundEngine } from '../v3_3/audio/soundEngine';
import { ViscousCursor } from '../v2/components/ViscousCursor';
import { DEFAULT_SITE_CUSTOMIZATION, type SiteCustomizationConfig } from '../v2/shared/customization';
import '../v3_3/styles/rpg.css';
import './styles/v2Popups.css';
import { PocketSettingsModal } from './components/PocketModals';
import {
  DEFAULT_OVERLAY_FLAGS,
  MinecraftDualLayerRig,
  type MinecraftSkinOverlayFlags,
} from './world/minecraftPlayerRig';
import type { RotisserieReadyEvent } from './wildlife/wildlifeEcosystem';
import {
  createFreshPocketSave,
  getPocketQualityConfig,
  loadPocketSave,
  loadPocketSettings,
  markPlateVisited,
  savePocketSettings,
  savePocketState,
  type PocketPlateId,
  type PocketSettings,
} from './settings/pocketSettings';
import {
  areCloudCurtainAssetsReady,
  preloadAllPocketAssets,
  preloadCloudCurtainAssets,
  preloadDeferredPocketAssets,
  preloadProgressiveDetailBatches,
  type ProgressiveAssetTier,
} from './world/pocketAssetLoader';
import { CozyAudioEngine } from './audio/cozyAudioEngine';
import { JetpackAudioController } from './audio/jetpackAudio';
import { PocketV2Banner } from './components/PocketV2Banner';
import { PocketHud, type ThrusterDiagEntry } from './components/PocketHud';
import { type CertFilterKey } from './world/bannerRenderer';
import {
  applyFixedWorldCameraFraming,
  CameraPresentationController,
  mapInputToFixedWorldXZ,
  projectBannerScreenRect,
} from './world/pocketCamera';
import { buildPocketWorldScene, type PocketWorldHandle, type V3WeatherMode } from './world/pocketWorldBuilder';
import { CharacterWetnessController } from './world/characterWetnessController';
import { KrakenRescueController } from './world/krakenRescueController';
import { OCEAN_Y, POCKET_BOUNDS, POCKET_PLATES, POCKET_SPAWN, type PocketBenchDef, type PocketPlateDef } from './world/pocketWorldData';
import { PressurePlateSystem, type IslandPoseLookup } from './world/pressurePlates';
import { ensureRapierInitialized, RapierSixIslandsSimulation } from './world/rapierPhysics';

function shortestAngleDiff(a: number, b: number): number {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + shortestAngleDiff(a, b) * t;
}

interface LoadingCloudSpec {
  id: string;
  side: 'left' | 'right';
  textureUrl: string;
  xPct: number;
  targetTopPct: number;
  widthPx: number;
  aspectRatio: number;
  enterAtPct: number;
  riseSpan: number;
  delayMs: number;
  driftMul: number;
  durationMs: number;
  depthLayer: 'far' | 'mid' | 'near' | 'fore';
  opacity: number;
}

function buildHalfLoadingClouds(side: 'left' | 'right'): LoadingCloudSpec[] {
  const layers: Array<'far' | 'mid' | 'near' | 'fore'> = ['far', 'mid', 'near', 'fore'];
  const list: LoadingCloudSpec[] = [];
  const totalPerSide = 24;

  for (let idx = 0; idx < totalPerSide; idx++) {
    const row = Math.floor(idx / 4);
    const col = idx % 4;
    const layer = layers[(idx * 3 + row) % layers.length]!;
    const jitterX = ((idx * 37) % 13) - 6;
    const jitterY = ((idx * 29) % 13) - 6;

    const rawLeftX = -10 + col * 15.5 + (row % 2) * 3.5 + jitterX * 0.45;
    const rawRightX = 43 + col * 15.5 + (row % 2) * 3.5 + jitterX * 0.45;
    const xPct = side === 'left' ? Math.min(43, rawLeftX) : Math.max(41, rawRightX);
    const targetTopPct = -10 + row * 17 + jitterY * 0.7;

    const baseEnter = ((row * 3 + col * 5 + (side === 'right' ? 2 : 0)) % 14) * 5.6;
    const enterAtPct = Math.min(78, Math.max(0, baseEnter));
    const riseSpan = 20 + ((idx * 11) % 12);

    const widthByLayer =
      layer === 'far'
        ? 165
        : layer === 'mid'
        ? 230
        : layer === 'near'
        ? 295
        : 360;

    // 100% authentic uploaded user cloud textures only (zero procedural/SVG vector shapes)
    const textureUrl =
      CLOUD_TEXTURE_URLS[(idx * 5 + (side === 'right' ? 3 : 0)) % CLOUD_TEXTURE_URLS.length]!;

    list.push({
      id: `${side}-${idx}`,
      side,
      textureUrl,
      xPct,
      targetTopPct,
      widthPx: widthByLayer + ((idx * 43) % 72),
      aspectRatio: 0.64,
      enterAtPct,
      riseSpan,
      delayMs: layer === 'fore' ? 0 : layer === 'near' ? 35 : layer === 'mid' ? 75 : 115,
      driftMul: layer === 'fore' ? 1.42 : layer === 'near' ? 1.24 : layer === 'mid' ? 1.05 : 0.88,
      durationMs: layer === 'fore' ? 880 : layer === 'near' ? 1020 : layer === 'mid' ? 1180 : 1340,
      depthLayer: layer,
      opacity: layer === 'far' ? 0.86 : layer === 'mid' ? 0.92 : 0.98,
    });
  }
  return list;
}

const LEFT_LOADING_CLOUDS = buildHalfLoadingClouds('left');
const RIGHT_LOADING_CLOUDS = buildHalfLoadingClouds('right');

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

// StrictMode-safe shared boot preloader so React dev double-invocation never strands progress at 98%
interface BootPreloadState {
  promise: Promise<void> | null;
  pct: number;
  done: boolean;
  cloudsReady: boolean;
  listeners: Set<(pct: number, done: boolean, cloudsReady: boolean) => void>;
}

const BOOT_PRELOAD_STATE: BootPreloadState = {
  promise: null,
  pct: 0,
  done: false,
  cloudsReady: areCloudCurtainAssetsReady(),
  listeners: new Set(),
};

function startSharedBootPreload(data: PortfolioDataResponse | null): void {
  if (BOOT_PRELOAD_STATE.promise) return;
  const emit = (pct: number, done: boolean, cloudsReady = BOOT_PRELOAD_STATE.cloudsReady) => {
    BOOT_PRELOAD_STATE.pct = Math.max(BOOT_PRELOAD_STATE.pct, pct);
    if (done) BOOT_PRELOAD_STATE.done = true;
    if (cloudsReady) BOOT_PRELOAD_STATE.cloudsReady = true;
    for (const fn of BOOT_PRELOAD_STATE.listeners) {
      fn(BOOT_PRELOAD_STATE.pct, BOOT_PRELOAD_STATE.done, BOOT_PRELOAD_STATE.cloudsReady);
    }
  };
  let emitTrickle: number | null = null;
  const work = (async () => {
    // Stage 0: Decode the 6 cloud curtain PNGs exclusively first so clouds never appear half-loaded
    await preloadCloudCurtainAssets();
    emit(Math.max(BOOT_PRELOAD_STATE.pct, 12), false, true);

    if (typeof window !== 'undefined' && emitTrickle === null) {
      emitTrickle = window.setInterval(() => {
        if (BOOT_PRELOAD_STATE.done) {
          if (emitTrickle !== null) window.clearInterval(emitTrickle);
          return;
        }
        const cur = BOOT_PRELOAD_STATE.pct;
        if (cur < 95) {
          const step = cur < 50 ? 2.1 : cur < 80 ? 0.9 : 0.3;
          emit(Math.min(95, Number((cur + step).toFixed(1))), false, true);
        }
      }, 110);
    }

    // Stage 1: Critical playable core (compressed islands, banner, player, props, trees, kraken, Rapier WASM)
    await Promise.all([
      ensureRapierInitialized(),
      preloadAllPocketAssets(
        (loaded, total) => {
          emit(Math.min(99, Math.round((loaded / Math.max(1, total)) * 100)), false, true);
        },
        data
      ),
    ]);
  })().catch(() => undefined);

  const hardGuard = new Promise<void>((resolve) => {
    if (typeof window !== 'undefined') window.setTimeout(resolve, 25000);
    else resolve();
  });

  BOOT_PRELOAD_STATE.promise = Promise.race([work, hardGuard]).then(() => {
    if (emitTrickle !== null) window.clearInterval(emitTrickle);
    emit(100, true, true);
  });
}

export const V3_4App: React.FC = () => {
  const { data, loading, error } = usePortfolioData();
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [assetsReady, setAssetsReady] = useState(false);
  const [cloudsReady, setCloudsReady] = useState(() => BOOT_PRELOAD_STATE.cloudsReady);
  const [curtainOpen, setCurtainOpen] = useState(false);
  const [curtainDone, setCurtainDone] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [smoothLoadPct, setSmoothLoadPct] = useState(0);
  const smoothLoadPctRef = useRef(0);

  const [saveState, setSaveState] = useState(() => loadPocketSave());
  const [settings, setSettings] = useState<PocketSettings>(() => loadPocketSettings());

  const [activePlate, setActivePlate] = useState<PocketPlateId | null>(null);
  const [bannerPage, setBannerPage] = useState(0);
  const certFilter: CertFilterKey = 'ALL';
  const [presentationUiReady, setPresentationUiReady] = useState(false);
  const [bannerRect, setBannerRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [hoveredPlate, setHoveredPlate] = useState<PocketPlateDef | null>(null);
  const [nearbyBench, setNearbyBench] = useState<PocketBenchDef | null>(null);
  const [sittingBenchId, setSittingBenchId] = useState<string | null>('bench_i1');
  const [standingIslandId, setStandingIslandId] = useState<string | null>('island_01_profile');
  const [jetpackThrottleUi, setJetpackThrottleUi] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [devDiagOpen, setDevDiagOpen] = useState<boolean>(
    () => import.meta.env.DEV && window.location.search.includes('debug=thrusters')
  );
  const [devThrusterDiag, setDevThrusterDiag] = useState<ThrusterDiagEntry[] | null>(null);

  const keysRef = useRef<Set<string>>(new Set());
  const spacePressedAtRef = useRef<number>(0);
  const spaceStartedAirborneRef = useRef<boolean>(false);
  const playerGroundedRef = useRef<boolean>(true);
  const touchDirRef = useRef({ x: 0, z: 0 });
  const touchFlyHeldRef = useRef(false);
  const touchFlyPressedAtRef = useRef(0);
  const touchFlyStartedAirborneRef = useRef(false);
  const pointerHeldRef = useRef(false);
  const pointerClientRef = useRef({ x: 0, y: 0 });
  const curtainDoneRef = useRef(false);

  const playerYawRef = useRef(Math.PI + 0.35);
  const interactTimerRef = useRef(0);
  const turnTimerRef = useRef(0);
  const landAnimTimerRef = useRef(0);
  const ragdollTimerRef = useRef(0);
  const jumpSquatTimerRef = useRef(0);
  const airTimeRef = useRef(0);
  const sinkingInSeaRef = useRef(false);
  const sinkTimerRef = useRef(0);
  const seatLerpRef = useRef<{
    active: boolean;
    t: number;
    dur: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromYaw: number;
    toYaw: number;
  }>({
    active: false,
    t: 0,
    dur: 0.34,
    fromPos: new THREE.Vector3(),
    toPos: new THREE.Vector3(),
    fromYaw: 0,
    toYaw: 0,
  });

  const saveRef = useRef(saveState);
  const settingsRef = useRef(settings);
  const modalOpenRef = useRef(false);
  const hoveredPlateRef = useRef<PocketPlateDef | null>(null);
  const nearbyBenchRef = useRef<PocketBenchDef | null>(null);
  const sittingBenchIdRef = useRef<string | null>('bench_i1');
  const worldRef = useRef<PocketWorldHandle | null>(null);
  const krakenRescueRef = useRef<KrakenRescueController | null>(null);
  const nightSyncFnRef = useRef<((isNight: boolean, nightBgUrl: string) => void) | null>(null);
  const playerRigRef = useRef<MinecraftDualLayerRig | null>(null);
  const [customSkinUrl, setCustomSkinUrl] = useState<string | null>(null);
  const [customOverlay, setCustomOverlay] = useState<MinecraftSkinOverlayFlags | null>(null);
  const simRef = useRef<RapierSixIslandsSimulation | null>(null);
  const camCtrlRef = useRef(new CameraPresentationController());
  const activePlateRef = useRef<PocketPlateId | null>(null);
  const bannerPageRef = useRef(0);
  const certFilterRef = useRef<CertFilterKey>('ALL');
  const bannerRevealRef = useRef(0);
  const dataRef = useRef(data);
  const loadingRef = useRef(loading);
  const devDiagOpenRef = useRef(devDiagOpen);
  const jetAudioRef = useRef<JetpackAudioController | null>(null);
  const cozyAudioRef = useRef<CozyAudioEngine | null>(null);
  const qualitySyncFnRef = useRef<((cfg: ReturnType<typeof getPocketQualityConfig>) => void) | null>(null);

  // Smoothly interpolate V3 loading counter to 100 before morphing into "click here"
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.004, (now - last) / 1000));
      last = now;
      const cur = smoothLoadPctRef.current;
      const diff = loadPct - cur;
      if (Math.abs(diff) < 0.25) {
        smoothLoadPctRef.current = loadPct;
        setSmoothLoadPct(loadPct);
        return;
      }
      const next = cur + diff * (1 - Math.exp(-8 * dt));
      smoothLoadPctRef.current = next;
      setSmoothLoadPct(next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loadPct]);

  const v3MorphReady = assetsReady && Math.round(smoothLoadPct) >= 100;

  // Staged Preload Pipeline (React StrictMode-safe): clouds decode first -> Stage 1 core -> progressive Stage 2/3!
  useEffect(() => {
    if (assetsReady) return;
    let active = true;
    const listener = (pct: number, done: boolean, cReady: boolean) => {
      if (!active) return;
      if (cReady) setCloudsReady(true);
      setLoadPct(pct);
      if (done) {
        setLoadPct(100);
        setAssetsReady(true);
      }
    };
    BOOT_PRELOAD_STATE.listeners.add(listener);
    startSharedBootPreload(data);
    // Sync immediately in case shared boot already finished
    if (BOOT_PRELOAD_STATE.done) {
      listener(100, true, true);
    } else if (BOOT_PRELOAD_STATE.pct > 0 || BOOT_PRELOAD_STATE.cloudsReady) {
      listener(BOOT_PRELOAD_STATE.pct, false, BOOT_PRELOAD_STATE.cloudsReady);
    }
    return () => {
      active = false;
      BOOT_PRELOAD_STATE.listeners.delete(listener);
    };
  }, [assetsReady]);

  // Progressive detail hydration AFTER Stage 1 core finishes (vines/grass -> wildlife -> boats/surfers -> underwater + audio)
  useEffect(() => {
    if (!assetsReady) return;
    void preloadProgressiveDetailBatches((tier: ProgressiveAssetTier) => {
      const w = worldRef.current;
      if (!w) return;
      w.hydrateTier(tier);
      if (tier === 'flora') {
        const d = dataRef.current;
        const wEnabled = Boolean(d?.customizationV2?.layout?.enableWeatherEffects);
        const wMode = (d?.customizationV2?.layout?.weatherMode ?? 'fall') as V3WeatherMode;
        const wInt = Number(d?.customizationV2?.layout?.weatherIntensity ?? 1.0);
        const bgs = d?.customizationV2?.assets?.v3Backgrounds;
        const bgUrl = !wEnabled
          ? (bgs?.summer || SEASON_BACKGROUND_URLS.summer)
          : wMode === 'cherry-blossom'
            ? (bgs?.spring || SEASON_BACKGROUND_URLS.spring)
            : wMode === 'rain'
              ? (bgs?.rainy || SEASON_BACKGROUND_URLS.rainy)
              : wMode === 'fall'
                ? (bgs?.fall || SEASON_BACKGROUND_URLS.fall)
                : wMode === 'snow'
                  ? (bgs?.snow || SEASON_BACKGROUND_URLS.snow)
                  : (bgs?.summer || SEASON_BACKGROUND_URLS.summer);
        w.setWeatherState(wEnabled, wMode, wInt, bgUrl);
      } else if (tier === 'ocean') {
        const bgs = dataRef.current?.customizationV2?.assets?.v3Backgrounds;
        w.setNightMode(Boolean(settingsRef.current.nightMode), bgs?.night || SEASON_BACKGROUND_URLS.night);
      }
    }, dataRef.current);
  }, [assetsReady]);

  useEffect(() => {
    if (assetsReady && data) preloadDeferredPocketAssets(data);
  }, [assetsReady, data]);

  // Cloud-curtain reveal handler: blur focused button (avoids aria-hidden focus warning), unlock audio & split the layered clouds!
  const enterWorld = useCallback(() => {
    if (!assetsReady || curtainOpen) return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    soundEngine.unlock();
    jetAudioRef.current?.unlockAndStart(settingsRef.current.muted);
    cozyAudioRef.current?.unlockAndStart(settingsRef.current.muted);
    soundEngine.playMenuClick();
    setCurtainOpen(true);
    window.setTimeout(() => {
      curtainDoneRef.current = true;
      setCurtainDone(true);
    }, settingsRef.current.reducedMotion ? 160 : 1220);
  }, [assetsReady, curtainOpen]);

  useEffect(() => {
    curtainDoneRef.current = curtainDone;
    if (!assetsReady || !settings.reducedMotion || curtainDone) return;
    const tid = window.setTimeout(() => enterWorld(), 80);
    return () => window.clearTimeout(tid);
  }, [assetsReady, settings.reducedMotion, curtainDone, enterWorld]);

  useEffect(() => {
    savePocketState(saveState);
    saveRef.current = saveState;
  }, [saveState]);

  useEffect(() => {
    settingsRef.current = settings;
    savePocketSettings(settings);
    soundEngine.setMuted(settings.muted);
    qualitySyncFnRef.current?.(getPocketQualityConfig(settings.qualityPreset, settings.reducedMotion));
  }, [settings]);

  // Sync live portfolio data, weather + seasonal sky backdrop, player skin & active banner exhibit
  const activeWeatherEnabled = Boolean(data?.customizationV2?.layout?.enableWeatherEffects);
  const activeWeatherMode = (data?.customizationV2?.layout?.weatherMode ?? 'fall') as V3WeatherMode;
  const activeWeatherIntensity = Number(data?.customizationV2?.layout?.weatherIntensity ?? 1.0);
  const v3Bgs = data?.customizationV2?.assets?.v3Backgrounds;
  const activeBackdropUrl = !activeWeatherEnabled
    ? (v3Bgs?.summer || SEASON_BACKGROUND_URLS.summer)
    : activeWeatherMode === 'cherry-blossom'
      ? (v3Bgs?.spring || SEASON_BACKGROUND_URLS.spring)
      : activeWeatherMode === 'rain'
        ? (v3Bgs?.rainy || SEASON_BACKGROUND_URLS.rainy)
        : activeWeatherMode === 'fall'
          ? (v3Bgs?.fall || SEASON_BACKGROUND_URLS.fall)
          : activeWeatherMode === 'snow'
            ? (v3Bgs?.snow || SEASON_BACKGROUND_URLS.snow)
            : (v3Bgs?.summer || SEASON_BACKGROUND_URLS.summer);
  const activeNightBgUrl = v3Bgs?.night || SEASON_BACKGROUND_URLS.night;
  const isNightMode = Boolean(settings.nightMode);
  const effectiveSkinUrl = customSkinUrl ?? data?.customizationV2?.assets?.v3SkinUrl ?? null;
  const effectiveSkinOverlay: MinecraftSkinOverlayFlags = {
    hat: customOverlay?.hat ?? data?.customizationV2?.layout?.v3SkinOverlay?.hat ?? DEFAULT_OVERLAY_FLAGS.hat,
    jacket: customOverlay?.jacket ?? data?.customizationV2?.layout?.v3SkinOverlay?.jacket ?? DEFAULT_OVERLAY_FLAGS.jacket,
    sleeves: customOverlay?.sleeves ?? data?.customizationV2?.layout?.v3SkinOverlay?.sleeves ?? DEFAULT_OVERLAY_FLAGS.sleeves,
    pants: customOverlay?.pants ?? data?.customizationV2?.layout?.v3SkinOverlay?.pants ?? DEFAULT_OVERLAY_FLAGS.pants,
  };

  useEffect(() => {
    dataRef.current = data;
    loadingRef.current = loading;
    activePlateRef.current = activePlate;
    bannerPageRef.current = bannerPage;
    certFilterRef.current = certFilter;
    worldRef.current?.setPresentationBanner(
      {
        plateId: activePlate,
        page: bannerPage,
        certFilter,
        revealProgress: bannerRevealRef.current,
      },
      data,
      loading
    );
    worldRef.current?.setWeatherState(
      activeWeatherEnabled,
      activeWeatherMode,
      activeWeatherIntensity,
      activeBackdropUrl
    );
    nightSyncFnRef.current?.(isNightMode, activeNightBgUrl);
  }, [
    activePlate,
    bannerPage,
    certFilter,
    data,
    loading,
    activeWeatherEnabled,
    activeWeatherMode,
    activeWeatherIntensity,
    activeBackdropUrl,
    isNightMode,
    activeNightBgUrl,
  ]);

  useEffect(() => {
    if (effectiveSkinUrl !== null) {
      playerRigRef.current?.applySkinUrl(effectiveSkinUrl);
    }
    playerRigRef.current?.setOverlayVisibility(effectiveSkinOverlay);
  }, [
    effectiveSkinUrl,
    effectiveSkinOverlay.hat,
    effectiveSkinOverlay.jacket,
    effectiveSkinOverlay.sleeves,
    effectiveSkinOverlay.pants,
  ]);

  // Freeze player locomotion & jetpack cleanly during presentation transition/view or settings
  useEffect(() => {
    const open = Boolean(activePlate) || settingsOpen || !assetsReady;
    modalOpenRef.current = open;
    if (open) {
      keysRef.current.clear();
      touchFlyHeldRef.current = false;
      pointerHeldRef.current = false;
      jetAudioRef.current?.updateThrust(0, settingsRef.current.muted);
    }
  }, [activePlate, settingsOpen, assetsReady]);

  const openPlatePresentation = useCallback((id: PocketPlateId) => {
    soundEngine.unlock();
    soundEngine.playMemoryUnlock(false);
    interactTimerRef.current = 0.45;
    setBannerPage(0);
    setActivePlate(id);
    activePlateRef.current = id;
    bannerPageRef.current = 0;
    bannerRevealRef.current = 0.16;
    setPresentationUiReady(true);
    camCtrlRef.current.enterPresentation();
    setSaveState((prev) => markPlateVisited(prev, id));
  }, []);

  const closePlatePresentation = useCallback(() => {
    if (camCtrlRef.current.state === 'OVERVIEW') return;
    soundEngine.playMenuClick();
    setPresentationUiReady(false);
    camCtrlRef.current.exitPresentation();
  }, []);

  useEffect(() => {
    devDiagOpenRef.current = devDiagOpen;
    if (!devDiagOpen) setDevThrusterDiag(null);
  }, [devDiagOpen]);

  const standUpFromBench = useCallback(() => {
    const bId = sittingBenchIdRef.current;
    if (!bId) return;
    const seatTmp = new THREE.Vector3();
    const exitTmp = new THREE.Vector3();
    const yaw = worldRef.current?.getBenchWorldPose(bId, seatTmp, exitTmp);
    if (yaw !== null && yaw !== undefined) {
      simRef.current?.snapPlayerToBench(exitTmp.x, exitTmp.y + 0.04, exitTmp.z);
      seatLerpRef.current = {
        active: true,
        t: 0,
        dur: 0.32,
        fromPos: seatTmp.clone(),
        toPos: exitTmp.clone(),
        fromYaw: playerYawRef.current,
        toYaw: yaw,
      };
    }
    simRef.current?.setPlayerSitting(false);
    sittingBenchIdRef.current = null;
    setSittingBenchId(null);
  }, []);

  const handleInteract = useCallback(() => {
    if (modalOpenRef.current) return;
    if (hoveredPlateRef.current) {
      standUpFromBench();
      openPlatePresentation(hoveredPlateRef.current.id);
      return;
    }
    if (sittingBenchIdRef.current) {
      standUpFromBench();
      soundEngine.playMenuClick();
      return;
    }
    if (nearbyBenchRef.current) {
      const targetId = nearbyBenchRef.current.id;
      const seatTmp = new THREE.Vector3();
      const seatYaw = worldRef.current?.getBenchWorldPose(targetId, seatTmp);
      const startPos = simRef.current?.playerRb.translation();
      if (seatYaw !== null && seatYaw !== undefined && startPos) {
        seatLerpRef.current = {
          active: true,
          t: 0,
          dur: 0.36,
          fromPos: new THREE.Vector3(
            startPos.x,
            startPos.y - RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET,
            startPos.z
          ),
          toPos: seatTmp.clone(),
          fromYaw: playerYawRef.current,
          toYaw: seatYaw,
        };
      }
      simRef.current?.setPlayerSitting(true);
      sittingBenchIdRef.current = targetId;
      setSittingBenchId(targetId);
      soundEngine.playMenuClick();
    }
  }, [openPlatePresentation, standUpFromBench]);

  // Controls: WASD Steer, Hold Space Jetpack Thrust, E/Esc Presentation Return, Arrows Slide Nav, 1-6 Plates
  useEffect(() => {
    const unlockAllAudio = () => {
      soundEngine.unlock();
      jetAudioRef.current?.unlockAndStart(settingsRef.current.muted);
      cozyAudioRef.current?.unlockAndStart(settingsRef.current.muted);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      unlockAllAudio();
      if (import.meta.env.DEV && e.code === 'F9') {
        e.preventDefault();
        setDevDiagOpen((v) => !v);
        return;
      }
      if (assetsReady && !curtainOpen && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        enterWorld();
        return;
      }
      if (!assetsReady) return;

      if (e.code === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else if (camCtrlRef.current.isBlockingGameplay()) closePlatePresentation();
        return;
      }

      // Presentation Mode Keyboard Controls: `E` returns cleanly; `Space` jumps off the plate; `WASD/Arrows` walk off the plate
      if (camCtrlRef.current.isBlockingGameplay() && !settingsOpen) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.code === 'KeyE') {
          e.preventDefault();
          closePlatePresentation();
          return;
        }
        if (e.code === 'Space') {
          e.preventDefault();
          closePlatePresentation();
          spacePressedAtRef.current = performance.now();
          spaceStartedAirborneRef.current = false;
          if (sittingBenchIdRef.current) standUpFromBench();
          jumpSquatTimerRef.current = 0.16;
          if (simRef.current?.triggerSingleJump()) {
            soundEngine.playMenuClick();
            landAnimTimerRef.current = 0;
          }
          keysRef.current.add('Space');
          worldRef.current?.setControlKey('Space', true);
          return;
        }
        if (
          e.code === 'KeyW' ||
          e.code === 'KeyA' ||
          e.code === 'KeyS' ||
          e.code === 'KeyD' ||
          e.code.startsWith('Arrow')
        ) {
          closePlatePresentation();
        } else {
          return;
        }
      }

      if (modalOpenRef.current) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat && !keysRef.current.has('Space')) {
          spacePressedAtRef.current = performance.now();
          const wasAirborne = !playerGroundedRef.current;
          spaceStartedAirborneRef.current = wasAirborne;
          if (!wasAirborne) {
            if (sittingBenchIdRef.current) standUpFromBench();
            jumpSquatTimerRef.current = 0.16;
            if (simRef.current?.triggerSingleJump()) {
              soundEngine.playMenuClick();
              landAnimTimerRef.current = 0;
            }
          }
        }
      }
      keysRef.current.add(e.code);
      worldRef.current?.setControlKey(e.code, true);

      if (e.code === 'KeyE') {
        e.preventDefault();
        handleInteract();
      } else if (e.key >= '1' && e.key <= '6') {
        const plate = POCKET_PLATES[Number(e.key) - 1];
        if (plate) openPlatePresentation(plate.id);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      worldRef.current?.setControlKey(e.code, false);
      if (e.code === 'Space') {
        spacePressedAtRef.current = 0;
        spaceStartedAirborneRef.current = false;
      }
    };
    const onPointerDown = () => unlockAllAudio();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [assetsReady, curtainOpen, enterWorld, settingsOpen, handleInteract, openPlatePresentation, closePlatePresentation]);

  // Main Three.js + Fixed Camera + Rapier 3D + Centralized Animation Architecture
  useEffect(() => {
    if (!assetsReady) return;
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x95e3e9);
    scene.fog = new THREE.FogExp2(0x9ee7ec, 0.0014);

    // Subtle soft DaySkyHDRI IBL reflections + warm sunlit ambiance without metallic glare
    let skyEnvTex: THREE.Texture | null = null;
    new THREE.TextureLoader().load('/textures/v3_4/day_sky_hdri.jpg', (tex) => {
      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      skyEnvTex = tex;
      scene.environment = tex;
      (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.28;
    });

    // Distinct Soft Warm-Daylight Sky Dome separating sky horizon cleanly from darker underwater sea!
    const skyDomeGeo = new THREE.SphereGeometry(125, 24, 16);
    const skyDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x5ec6d8) },
        uHorizon: { value: new THREE.Color(0xc5f3f2) },
        uAbyss: { value: new THREE.Color(0x0b5263) },
      },
      vertexShader: `
        varying vec3 vWPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uAbyss;
        varying vec3 vWPos;
        void main() {
          float h = clamp((vWPos.y + 4.0) / 56.0, -1.0, 1.0);
          vec3 col = h >= 0.0
            ? mix(uHorizon, uTop, pow(h, 0.65))
            : mix(uHorizon, uAbyss, pow(-h, 0.5));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyDomeGeo, skyDomeMat);
    scene.add(skyDome);

    const camera = new THREE.PerspectiveCamera(
      30,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      420
    );
    applyFixedWorldCameraFraming(camera, container.clientWidth, container.clientHeight);

    const initQ = getPocketQualityConfig(settingsRef.current.qualityPreset, settingsRef.current.reducedMotion);
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, initQ.maxPixelRatio));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(
      new UnrealBloomPass(
        new THREE.Vector2(container.clientWidth, container.clientHeight),
        0.14,
        0.25,
        0.98
      )
    );
    composer.addPass(new OutputPass());

    let activeQ = initQ;
    qualitySyncFnRef.current = (cfg) => {
      activeQ = cfg;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, cfg.maxPixelRatio));
      renderer.setSize(container.clientWidth, container.clientHeight);
      composer.setSize(container.clientWidth, container.clientHeight);
      worldRef.current?.setQualityPreset(settingsRef.current.qualityPreset);
    };

    // Coherent Indie Sunlight + Soft Sky/Terracotta Bounce + Crisp Ground Shadows
    const hemi = new THREE.HemisphereLight(0xd6f7fa, 0xd19465, 0.94);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff2d9, 2.02);
    sun.position.set(-12, 24, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(initQ.shadowSize, initQ.shadowSize);
    sun.shadow.camera.left = -15.5;
    sun.shadow.camera.right = 15.5;
    sun.shadow.camera.top = 15.5;
    sun.shadow.camera.bottom = -15.5;
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 62;
    sun.shadow.bias = -0.0007;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0xfff3e0, 0.50);
    fill.position.set(14, 7, 14);
    scene.add(fill);

    // Physics, World, Audio
    const sim = new RapierSixIslandsSimulation();
    simRef.current = sim;
    const plateSystem = new PressurePlateSystem();
    const world = buildPocketWorldScene(scene, plateSystem);
    worldRef.current = world;
    // Catch up any progressive tiers that completed while the user viewed the cloud curtain
    world.hydrateTier('world');
    world.hydrateTier('flora');
    world.hydrateTier('wildlife');
    world.hydrateTier('ocean');
    world.hydrateTier('underwater');
    world.setQualityPreset(settingsRef.current.qualityPreset);
    world.setWeatherState(
      activeWeatherEnabled,
      activeWeatherMode,
      activeWeatherIntensity,
      activeBackdropUrl
    );
    const jetAudio = new JetpackAudioController();
    jetAudioRef.current = jetAudio;
    const cozyAudio = new CozyAudioEngine();
    cozyAudioRef.current = cozyAudio;

    // Player Container & Dual-Layer Minecraft 64x64 Skin Character Rig
    const playerContainer = new THREE.Group();
    playerContainer.position.set(POCKET_SPAWN.x, POCKET_SPAWN.y - RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET, POCKET_SPAWN.z);
    scene.add(playerContainer);

    const playerRig = new MinecraftDualLayerRig(effectiveSkinUrl, effectiveSkinOverlay);
    playerRigRef.current = playerRig;
    const playerMesh = playerRig.root;
    playerMesh.rotation.y = playerYawRef.current;
    playerContainer.add(playerMesh);
    const wetnessCtrl = new CharacterWetnessController(playerMesh, scene);
    const krakenRescue = new KrakenRescueController(scene);
    krakenRescueRef.current = krakenRescue;

    // Smoothly interpolated Day <-> Moonlit Night palette constants (1.15s transition)
    let skyNightMix = Boolean(settingsRef.current.nightMode) ? 1 : 0;
    let targetSkyNight = skyNightMix;
    const cDayBg = new THREE.Color(0x95e3e9);
    const cNightBg = new THREE.Color(0x0f1a33);
    const cDayFog = new THREE.Color(0x9ee7ec);
    const cNightFog = new THREE.Color(0x162447);
    const cDayTop = new THREE.Color(0x5ec6d8);
    const cNightTop = new THREE.Color(0x070d1f);
    const cDayHor = new THREE.Color(0xc5f3f2);
    const cNightHor = new THREE.Color(0x1d315c);
    const cDayAby = new THREE.Color(0x0b5263);
    const cNightAby = new THREE.Color(0x040b18);
    const cDayHemiSky = new THREE.Color(0xd6f7fa);
    const cNightHemiSky = new THREE.Color(0x6e8ec9);
    const cDayHemiGnd = new THREE.Color(0xd19465);
    const cNightHemiGnd = new THREE.Color(0x1e293b);
    const cDaySun = new THREE.Color(0xfff2d9);
    const cNightSun = new THREE.Color(0xcbe0ff);
    const cDayFill = new THREE.Color(0xfff3e0);
    const cNightFill = new THREE.Color(0x7ba4e8);
    const bgTmpCol = new THREE.Color();

    const applySkyMix = (mix: number) => {
      if (scene.background instanceof THREE.Color) {
        scene.background.copy(cDayBg).lerp(cNightBg, mix);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(cDayFog).lerp(cNightFog, mix);
        scene.fog.density = 0.0014 + mix * 0.0005;
      }
      skyDomeMat.uniforms.uTop.value.copy(bgTmpCol.copy(cDayTop).lerp(cNightTop, mix));
      skyDomeMat.uniforms.uHorizon.value.copy(bgTmpCol.copy(cDayHor).lerp(cNightHor, mix));
      skyDomeMat.uniforms.uAbyss.value.copy(bgTmpCol.copy(cDayAby).lerp(cNightAby, mix));
      hemi.color.copy(cDayHemiSky).lerp(cNightHemiSky, mix);
      hemi.groundColor.copy(cDayHemiGnd).lerp(cNightHemiGnd, mix);
      hemi.intensity = 0.94 - mix * 0.38;
      sun.color.copy(cDaySun).lerp(cNightSun, mix);
      sun.intensity = 2.02 - mix * 1.14;
      fill.color.copy(cDayFill).lerp(cNightFill, mix);
      fill.intensity = 0.50 - mix * 0.16;
      renderer.toneMappingExposure = 1.02 - mix * 0.08;
      (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.28 - mix * 0.14;
      krakenRescue.setNightMix(mix);
    };

    const applyNightLighting = (night: boolean, nightBgUrl: string) => {
      targetSkyNight = night ? 1 : 0;
      world.setNightMode(night, nightBgUrl);
    };
    nightSyncFnRef.current = applyNightLighting;
    applySkyMix(skyNightMix);
    world.setNightMode(Boolean(settingsRef.current.nightMode), activeNightBgUrl);

    // Pre-compile WebGL shaders/textures while cloud curtain covers the scene to avoid mid-flight stalls
    try {
      renderer.compile(scene, camera);
    } catch {
      // Ignore if test context lacks WebGL
    }

    // Start player calmly seated on Island 1 wooden bench (`bench_i1`)
    const initSeatPos = new THREE.Vector3();
    const initSeatYaw = world.getBenchWorldPose('bench_i1', initSeatPos);
    if (initSeatYaw !== null) {
      sim.setPlayerSitting(true);
      sim.snapPlayerToBench(initSeatPos.x, initSeatPos.y, initSeatPos.z);
      playerContainer.position.copy(initSeatPos);
      playerYawRef.current = initSeatYaw;
      playerMesh.rotation.y = initSeatYaw;
      sittingBenchIdRef.current = 'bench_i1';
      setSittingBenchId('bench_i1');
    }

    const jetMats: THREE.MeshStandardMaterial[] = playerRig.getJetpackMaterials();

    const onResize = () => {
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camCtrlRef.current.update(camera, 0, w, h);
      renderer.setSize(w, h);
      composer.setSize(w, h);
      if (camCtrlRef.current.isPresentationReady()) {
        setBannerRect(projectBannerScreenRect(camera, w, h));
      }
    };
    window.addEventListener('resize', onResize);

    const islandPoseMap = new Map<string, IslandPoseLookup>();
    const seatPosVec = new THREE.Vector3();
    const chickenPosVec = new THREE.Vector3();
    const cursorRaycaster = new THREE.Raycaster();
    const cursorNdc = new THREE.Vector2();
    const cursorPlane = new THREE.Plane();
    const cursorHitVec = new THREE.Vector3();
    const cursorTargetVec = new THREE.Vector3();
    const cursorBeaconMat = new THREE.MeshBasicMaterial({
      color: 0x70f1ff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cursorBeaconRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.38, 24), cursorBeaconMat);
    cursorBeaconRing.rotation.x = -Math.PI / 2;
    cursorBeaconRing.visible = false;
    scene.add(cursorBeaconRing);

    const onCanvasPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || e.target !== renderer.domElement) return;
      if (modalOpenRef.current || !curtainDoneRef.current || camCtrlRef.current.isBlockingGameplay()) return;
      pointerHeldRef.current = true;
      pointerClientRef.current = { x: e.clientX, y: e.clientY };
    };
    const onCanvasPointerMove = (e: PointerEvent) => {
      if (!pointerHeldRef.current) return;
      pointerClientRef.current = { x: e.clientX, y: e.clientY };
    };
    const clearPointerFlight = () => {
      pointerHeldRef.current = false;
    };
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', clearPointerFlight);
    window.addEventListener('pointercancel', clearPointerFlight);

    let activeRoastEvent: RotisserieReadyEvent | null = null;
    let dropletSoundCd = 0;
    let prevBannerRectKey = '';
    let last = performance.now();
    let raf = 0;
    let simClk = 0;
    let stepCd = 0;
    let uiThrottleSync = 0;
    let shadowRefreshAccum = 0;
    let prevIslandUi: string | null = 'island_01_profile';
    let leanPitch = 0;
    let leanRoll = 0;
    let prevVelX = 0;
    let prevVelY = 0;
    let prevVelZ = 0;
    let smoothAccelX = 0;
    let smoothAccelY = 0;
    let smoothAccelZ = 0;

    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      if (typeof document !== 'undefined' && document.hidden) {
        last = now;
        return;
      }
      // Cap frame render cadence cleanly (~60fps on 120Hz panels) to minimize laptop GPU thermals
      const elapsedMs = now - last;
      if (elapsedMs < 15.0) return;

      const dt = Math.max(0.001, Math.min(0.05, elapsedMs / 1000));
      last = now;
      simClk += dt;

      if (Math.abs(targetSkyNight - skyNightMix) > 0.0005) {
        const rate = dt / 1.15;
        if (skyNightMix < targetSkyNight) skyNightMix = Math.min(1, skyNightMix + rate);
        else skyNightMix = Math.max(0, skyNightMix - rate);
        applySkyMix(skyNightMix);
      } else if (skyNightMix !== targetSkyNight) {
        skyNightMix = targetSkyNight;
        applySkyMix(skyNightMix);
      }

      const blocked = modalOpenRef.current;
      if (interactTimerRef.current > 0) interactTimerRef.current = Math.max(0, interactTimerRef.current - dt);
      if (turnTimerRef.current > 0) turnTimerRef.current = Math.max(0, turnTimerRef.current - dt);
      if (landAnimTimerRef.current > 0) landAnimTimerRef.current = Math.max(0, landAnimTimerRef.current - dt);
      if (ragdollTimerRef.current > 0) ragdollTimerRef.current = Math.max(0, ragdollTimerRef.current - dt);
      if (jumpSquatTimerRef.current > 0) jumpSquatTimerRef.current = Math.max(0, jumpSquatTimerRef.current - dt);

      let rawX = 0;
      let rawZ = 0;
      const keys = keysRef.current;
      const spaceHoldThrust =
        (keys.has('Space') &&
          (spaceStartedAirborneRef.current ||
            (spacePressedAtRef.current > 0 && performance.now() - spacePressedAtRef.current >= 195))) ||
        (touchFlyHeldRef.current &&
          (touchFlyStartedAirborneRef.current ||
            (touchFlyPressedAtRef.current > 0 &&
              performance.now() - touchFlyPressedAtRef.current >= 165)));
      const keyThrustHeld = !blocked && spaceHoldThrust;

      if (!blocked) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) rawZ -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) rawZ += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) rawX -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) rawX += 1;
        rawX += touchDirRef.current.x;
        rawZ += touchDirRef.current.z;
      }

      const rel = mapInputToFixedWorldXZ(rawX, rawZ);
      let wishWorldX = rel.x;
      let wishWorldZ = rel.z;
      let cursorThrustHeld = false;
      let cursorTargetVy: number | undefined = undefined;

      // Primary mouse hold inside viewport: Physics-driven raycasted Cursor-Directed Level/Target Flight!
      if (
        pointerHeldRef.current &&
        !blocked &&
        curtainDoneRef.current &&
        !camCtrlRef.current.isBlockingGameplay() &&
        krakenRescue.getMission() !== 'RESCUE_PLAYER'
      ) {
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          cursorNdc.set(
            ((pointerClientRef.current.x - rect.left) / rect.width) * 2 - 1,
            -((pointerClientRef.current.y - rect.top) / rect.height) * 2 + 1
          );
          cursorRaycaster.setFromCamera(cursorNdc, camera);
          let hasTarget = false;
          let bestDist = Infinity;

          // 1) First intersect actual live island grass planes so pointing over an island targets its landing deck
          for (const islState of sim.islands) {
            cursorPlane.set(new THREE.Vector3(0, 1, 0), -islState.pos.y);
            if (cursorRaycaster.ray.intersectPlane(cursorPlane, cursorHitVec)) {
              const nx = (cursorHitVec.x - islState.pos.x) / (islState.def.rx * 1.08);
              const nz = (cursorHitVec.z - islState.pos.z) / (islState.def.rz * 1.08);
              if (nx * nx + nz * nz <= 1.0) {
                const camDist = cursorHitVec.distanceTo(camera.position);
                if (camDist < bestDist) {
                  bestDist = camDist;
                  cursorTargetVec.set(cursorHitVec.x, islState.pos.y + 0.42, cursorHitVec.z);
                  hasTarget = true;
                }
              }
            }
          }

          // 2) Horizontal flight cruise plane at player's current elevation so horizontal cursor flight doesn't rocket upward infinitely
          if (!hasTarget) {
            const pPos = sim.playerRb.translation();
            const cruiseY = Math.max(OCEAN_Y + 1.05, pPos.y - RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET);
            cursorPlane.set(new THREE.Vector3(0, 1, 0), -cruiseY);
            if (cursorRaycaster.ray.intersectPlane(cursorPlane, cursorHitVec)) {
              cursorTargetVec.set(
                THREE.MathUtils.clamp(cursorHitVec.x, POCKET_BOUNDS.minX, POCKET_BOUNDS.maxX),
                THREE.MathUtils.clamp(cruiseY + 0.25, OCEAN_Y + 0.8, 10.5),
                THREE.MathUtils.clamp(cursorHitVec.z, POCKET_BOUNDS.minZ, POCKET_BOUNDS.maxZ)
              );
              hasTarget = true;
            }
          }

          if (hasTarget) {
            const cp = sim.playerRb.translation();
            const footY = cp.y - RapierSixIslandsSimulation.PLAYER_FOOT_OFFSET;
            const dx = cursorTargetVec.x - cp.x;
            const dz = cursorTargetVec.z - cp.z;
            const dy = cursorTargetVec.y - footY;
            const dXZ = Math.hypot(dx, dz);
            if (dXZ > 0.14) {
              const scale = Math.min(1.0, dXZ / 1.15);
              wishWorldX = (dx / dXZ) * scale;
              wishWorldZ = (dz / dXZ) * scale;
            }
            if (!spaceHoldThrust && (dXZ > 0.28 || dy > 0.15 || footY - OCEAN_Y < 1.3)) {
              cursorThrustHeld = true;
              const safeMinDy = footY - OCEAN_Y < 1.35 ? Math.max(dy, 1.4) : dy;
              cursorTargetVy = THREE.MathUtils.clamp(safeMinDy * 2.4, -2.2, 4.6);
            }
            cursorBeaconRing.visible = true;
            cursorBeaconRing.position.set(cursorTargetVec.x, cursorTargetVec.y - 0.18, cursorTargetVec.z);
            cursorBeaconMat.opacity = 0.48 + Math.sin(simClk * 8) * 0.18;
          }
        }
      } else {
        cursorBeaconRing.visible = false;
      }

      const thrustHeld = keyThrustHeld || cursorThrustHeld;

      // Moving or thrusting immediately stands up cleanly onto Bench_ExitAnchor
      if (sittingBenchIdRef.current && (thrustHeld || Math.hypot(wishWorldX, wishWorldZ) > 0.12)) {
        standUpFromBench();
      }

      const krakenPlayerBusy = krakenRescue.getMission() === 'RESCUE_PLAYER';
      const isSitting = Boolean(sittingBenchIdRef.current) && !blocked && !krakenPlayerBusy;

      // Step Rapier 3D Simulation (suspend thrust & locomotion while seated or during Kraken player rescue!)
      const snap = sim.step(
        dt,
        wishWorldX,
        wishWorldZ,
        thrustHeld && !isSitting && !krakenPlayerBusy,
        blocked || isSitting || krakenPlayerBusy,
        krakenPlayerBusy || sinkingInSeaRef.current,
        keyThrustHeld ? undefined : cursorTargetVy
      );
      playerGroundedRef.current = snap.grounded;

      if (!snap.grounded && !isSitting && !krakenPlayerBusy) airTimeRef.current += dt;
      else airTimeRef.current = 0;

      if (snap.justLanded && !isSitting && !krakenPlayerBusy) {
        landAnimTimerRef.current = 0.24;
        soundEngine.playLand('grass');
        if (snap.justLandedSpeed > 7.4) {
          ragdollTimerRef.current = 0.78;
        }
      }
      if (snap.hitOcean && !sinkingInSeaRef.current && !krakenPlayerBusy) {
        // Dramatic surface splash + bubble plume, then allow player to genuinely sink deep before Kraken emerges
        world.spawnOceanSplash(snap.splashX, snap.splashZ, 1.65, undefined, 'player_entry');
        jetAudio.playWaterSplash(settingsRef.current.muted);
        cozyAudio.playWaterSplashSfx(settingsRef.current.muted);
        cozyAudio.playGentleBubbleSfx(settingsRef.current.muted);
        wetnessCtrl.soak(1.0);
        ragdollTimerRef.current = 1.15;
        sinkingInSeaRef.current = true;
        sinkTimerRef.current = 0;
      }
      if (sinkingInSeaRef.current) {
        sinkTimerRef.current += dt;
        // Player escaped back into sky using jetpack before Kraken arrived
        if (snap.footY > OCEAN_Y + 0.45 && !thrustHeld) {
          sinkingInSeaRef.current = false;
        } else if (snap.footY <= OCEAN_Y - 1.95 || sinkTimerRef.current >= 1.05) {
          sinkingInSeaRef.current = false;
          krakenRescue.beginRescue(
            { x: snap.pos.x, y: Math.min(OCEAN_Y - 1.2, snap.footY), z: snap.pos.z },
            sim.islands
          );
        }
      }
      if (snap.recovered) {
        sinkingInSeaRef.current = false;
        sittingBenchIdRef.current = null;
        setSittingBenchId(null);
        wetnessCtrl.soak(0.85);
        soundEngine.playMenuClick();
      }

      // Trigger Thank-You Rotisserie Chicken Collection if Kraken is idle and any habitat animal became roast
      if (!blocked && krakenRescue.canTrigger()) {
        const readyEvt = world.getWildlifeManager().getReadyRotisserieEvent();
        if (readyEvt) {
          readyEvt.getWorldPos(chickenPosVec);
          if (krakenRescue.beginChickenRetrieval(chickenPosVec, sim.islands)) {
            readyEvt.claim();
            activeRoastEvent = readyEvt;
          }
        }
      }

      const krakenOut = krakenRescue.update(dt, {
        islands: sim.islands,
        onSplash: (sx, sz, sc, kind) => world.spawnOceanSplash(sx, sz, sc, undefined, kind ?? 'kraken_emerge'),
        onWaterBubble: (bx, by, bz) => {
          world.spawnWaterBubble(bx, by, bz);
          cozyAudio.playGentleBubbleSfx(settingsRef.current.muted);
        },
        onEmergeSound: () => cozyAudio.playKrakenGentleEmerge(settingsRef.current.muted),
        onReleaseSound: () => soundEngine.playLand('grass'),
        onRetractSound: () => cozyAudio.playKrakenGentleSubmerge(settingsRef.current.muted),
      });

      const krakenCarryingNow = krakenOut.mission === 'RESCUE_PLAYER' && krakenOut.carryingPlayer;
      const krakenCarriedFootY = krakenOut.gripWorldPos.y - 0.78;
      if (krakenCarryingNow && krakenOut.justGrabbed) {
        sim.setPlayerSitting(true);
      }
      if (krakenCarryingNow) {
        sim.snapPlayerToBench(
          krakenOut.gripWorldPos.x,
          krakenCarriedFootY,
          krakenOut.gripWorldPos.z
        );
      }
      if (krakenOut.mission === 'RESCUE_PLAYER' && krakenOut.justReleased) {
        sim.setPlayerSitting(false);
        sim.snapPlayerToBench(
          krakenOut.dropTarget.x,
          krakenOut.dropTarget.y + 0.04,
          krakenOut.dropTarget.z
        );
        ragdollTimerRef.current = 0.46;
        wetnessCtrl.soak(1.0);
        wetnessCtrl.stampWetPatch(krakenOut.dropTarget.x, krakenOut.dropTarget.y, krakenOut.dropTarget.z, 2.3, 6.2);
      }

      if (activeRoastEvent) {
        if (krakenOut.carryingChicken) {
          activeRoastEvent.setCarriedWorldPos(krakenOut.gripWorldPos);
        }
        if (krakenOut.justCollectedChicken || (!krakenOut.active && krakenOut.mission === 'NONE')) {
          activeRoastEvent.completeCollection();
          activeRoastEvent = null;
        }
      }

      for (const isl of sim.islands) {
        islandPoseMap.set(isl.def.id, { pos: isl.pos, quat: isl.quat });
      }

      // Smooth sit/stand interpolation (zero jarring frame snaps!) + Kraken carry alignment
      if (krakenCarryingNow) {
        playerContainer.position.set(
          krakenOut.gripWorldPos.x,
          krakenCarriedFootY,
          krakenOut.gripWorldPos.z
        );
      } else if (seatLerpRef.current.active) {
        const sl = seatLerpRef.current;
        sl.t = Math.min(1, sl.t + dt / sl.dur);
        const u = sl.t * sl.t * (3 - 2 * sl.t);
        if (sittingBenchIdRef.current) {
          const sy = world.getBenchWorldPose(sittingBenchIdRef.current, seatPosVec);
          if (sy !== null) {
            sl.toPos.copy(seatPosVec);
            sl.toYaw = sy;
          }
          sim.snapPlayerToBench(sl.toPos.x, sl.toPos.y, sl.toPos.z);
        }
        playerContainer.position.lerpVectors(sl.fromPos, sl.toPos, u);
        // Subtle hop arc when standing up or sitting onto wooden slats
        playerContainer.position.y += Math.sin(u * Math.PI) * 0.14;
        playerYawRef.current = lerpAngle(sl.fromYaw, sl.toYaw, u);
        if (sl.t >= 1) sl.active = false;
      } else if (isSitting && sittingBenchIdRef.current) {
        const seatYaw = world.getBenchWorldPose(sittingBenchIdRef.current, seatPosVec);
        if (seatYaw !== null) {
          sim.snapPlayerToBench(seatPosVec.x, seatPosVec.y, seatPosVec.z);
          playerContainer.position.set(seatPosVec.x, seatPosVec.y, seatPosVec.z);
          playerYawRef.current = lerpAngle(playerYawRef.current, seatYaw, 1 - Math.exp(-15 * dt));
        }
      } else {
        playerContainer.position.set(snap.pos.x, snap.footY, snap.pos.z);
      }

      const hSpeed = Math.hypot(snap.vel.x, snap.vel.z);

      if (!isSitting && !krakenCarryingNow && hSpeed > 0.35 && !blocked) {
        const tYaw = Math.atan2(snap.vel.x, snap.vel.z);
        if (Math.abs(shortestAngleDiff(playerYawRef.current, tYaw)) > 0.75) {
          turnTimerRef.current = 0.22;
        }
        playerYawRef.current = lerpAngle(playerYawRef.current, tYaw, 1 - Math.exp(-13 * dt));
      }

      const ragSpin = ragdollTimerRef.current > 0 ? Math.sin(simClk * 20) * (ragdollTimerRef.current * 0.32) : 0;
      const targetLeanPitch = isSitting
        ? 0.04
        : krakenOut.carryingPlayer
          ? Math.sin(simClk * 4.5) * 0.16
          : !snap.grounded
            ? Math.min(0.24, hSpeed * 0.032) + (ragdollTimerRef.current > 0 ? ragSpin * 0.5 : 0)
            : ragSpin * 0.45;
      const targetLeanRoll = isSitting
        ? 0
        : krakenOut.carryingPlayer
          ? Math.cos(simClk * 3.8) * 0.18
          : !snap.grounded
            ? THREE.MathUtils.clamp(-rel.x * 0.16, -0.22, 0.22) + ragSpin
            : ragSpin;
      leanPitch += (targetLeanPitch - leanPitch) * (1 - Math.exp(-10 * dt));
      leanRoll += (targetLeanRoll - leanRoll) * (1 - Math.exp(-10 * dt));

      playerMesh.rotation.order = 'YXZ';
      playerMesh.rotation.y = playerYawRef.current;
      playerMesh.rotation.x = leanPitch;
      playerMesh.rotation.z = leanRoll;

      for (const jm of jetMats) {
        jm.emissiveIntensity = 0.14 + snap.jetpackThrottle * 2.25;
      }
      jetAudio.updateThrust(snap.jetpackThrottle, settingsRef.current.muted);

      uiThrottleSync += dt;
      if (uiThrottleSync >= 0.06) {
        uiThrottleSync = 0;
        setJetpackThrottleUi(snap.jetpackThrottle);
        if (prevIslandUi !== snap.standingIslandId) {
          prevIslandUi = snap.standingIslandId;
          setStandingIslandId(snap.standingIslandId);
        }
        if (import.meta.env.DEV && devDiagOpenRef.current) {
          setDevThrusterDiag(
            sim.islands.map((isl) => ({
              id: isl.def.id,
              hoverErrorY: isl.hoverErrorY,
              verticalVel: isl.verticalVel,
              totalRequiredLift: isl.totalRequiredLift,
              weightN: isl.weightN,
              landingLoadN: isl.landingLoadN,
              tauX: isl.angularDemand.tauX,
              tauZ: isl.angularDemand.tauZ,
              thrusters: [...isl.thrusterNormalized] as [number, number, number, number],
            }))
          );
        }
      }

      const pOut = plateSystem.step(
        dt,
        snap.pos.x,
        snap.footY,
        snap.pos.z,
        snap.grounded,
        blocked || krakenCarryingNow,
        islandPoseMap
      );
      if (pOut.activatedPlate) {
        openPlatePresentation(pOut.activatedPlate.id);
      }
      if (hoveredPlateRef.current?.id !== pOut.hoveredPlate?.id) {
        hoveredPlateRef.current = pOut.hoveredPlate;
        setHoveredPlate(pOut.hoveredPlate);
      }

      const nearBenchHit =
        !isSitting && snap.grounded && !blocked
          ? world.findNearestBench(playerContainer.position, 1.45)
          : null;
      if (nearbyBenchRef.current?.id !== nearBenchHit?.def.id) {
        nearbyBenchRef.current = nearBenchHit?.def ?? null;
        setNearbyBench(nearbyBenchRef.current);
      }

      // 1. Evaluate procedural dual-layer Minecraft limb animation with acceleration inertia, knee bend & fear
      const accLerp = 1 - Math.exp(-10 * dt);
      smoothAccelX += ((snap.vel.x - prevVelX) / dt - smoothAccelX) * accLerp;
      smoothAccelY += ((snap.vel.y - prevVelY) / dt - smoothAccelY) * accLerp;
      smoothAccelZ += ((snap.vel.z - prevVelZ) / dt - smoothAccelZ) * accLerp;
      prevVelX = snap.vel.x;
      prevVelY = snap.vel.y;
      prevVelZ = snap.vel.z;

      playerRig.updateAnimation(dt, {
        grounded: snap.grounded && !krakenCarryingNow,
        sitting: isSitting,
        swimming: sinkingInSeaRef.current && snap.footY < OCEAN_Y + 0.05,
        carriedByKraken: krakenOut.carryingPlayer,
        jetpackThrottle: snap.jetpackThrottle,
        hSpeed,
        velY: snap.vel.y,
        time: simClk,
        ragdollBlend: krakenOut.carryingPlayer
          ? 0.90
          : Math.min(1, ragdollTimerRef.current / 0.85),
        accelX: smoothAccelX,
        accelY: smoothAccelY,
        accelZ: smoothAccelZ,
        jumpSquatTimer: jumpSquatTimerRef.current,
        landCompression: Math.min(1, landAnimTimerRef.current / 0.24),
      });
      wetnessCtrl.update(dt, hSpeed, snap.grounded && !isSitting, snap.pos.x, snap.footY, snap.pos.z);
      if (wetnessCtrl.getWetness() > 0.15) {
        dropletSoundCd -= dt;
        if (dropletSoundCd <= 0) {
          dropletSoundCd = 0.45 + Math.random() * 0.55;
          cozyAudio.playWaterDroplet(settingsRef.current.muted);
        }
      }
      cozyAudio.updateSpatialAmbience(dt, playerContainer.position, settingsRef.current.muted, blocked);

      stepCd = Math.max(0, stepCd - dt);
      if (hSpeed > 1.2 && snap.grounded && !isSitting && !blocked && stepCd <= 0) {
        soundEngine.playFootstep(hSpeed > 4.4, 'grass');
        stepCd = hSpeed > 4.4 ? 0.25 : 0.36;
      }

      // 2. Sync dynamic islands, Pond fluid slosh, Bird flee/roast & read post-spring `Jetpack_Left/Right_Exhaust` sockets!
      world.setVisitedPlates(new Set(saveRef.current.visitedPlates), pOut.hoveredPlate?.id ?? null);

      // Update Presentation Camera State Machine (`OVERVIEW -> PRESENTATION_TRANSITION -> PRESENTATION -> RETURN_TRANSITION -> OVERVIEW`)
      const camEv = camCtrlRef.current.update(
        camera,
        dt,
        container.clientWidth,
        Math.max(1, container.clientHeight)
      );
      if (
        camEv.stateChangedToPresentation ||
        (camCtrlRef.current.state !== 'OVERVIEW' &&
          camCtrlRef.current.state !== 'RETURN_TRANSITION' &&
          camCtrlRef.current.progress >= 0.20)
      ) {
        const nextRect = projectBannerScreenRect(
          camera,
          container.clientWidth,
          Math.max(1, container.clientHeight)
        );
        const key = `${nextRect.left},${nextRect.top},${nextRect.width},${nextRect.height}`;
        if (key !== prevBannerRectKey) {
          prevBannerRectKey = key;
          setBannerRect(nextRect);
        }
        setPresentationUiReady(true);
      }
      if (camEv.stateChangedToOverview) {
        prevBannerRectKey = '';
        setPresentationUiReady(false);
        setBannerRect(null);
        setActivePlate(null);
        activePlateRef.current = null;
        bannerRevealRef.current = 0;
        world.setPresentationBanner(
          { plateId: null, page: 0, certFilter: certFilterRef.current, revealProgress: 0 },
          dataRef.current,
          loadingRef.current
        );
      } else if (activePlateRef.current) {
        const tgtRev = camCtrlRef.current.state === 'RETURN_TRANSITION' ? 0 : 1;
        const prevRev = bannerRevealRef.current;
        bannerRevealRef.current += (tgtRev - prevRev) * Math.min(1, dt * 8.5);
        if (Math.abs(bannerRevealRef.current - prevRev) > 0.004) {
          world.setPresentationBanner(
            {
              plateId: activePlateRef.current,
              page: bannerPageRef.current,
              certFilter: certFilterRef.current,
              revealProgress: bannerRevealRef.current,
            },
            dataRef.current,
            loadingRef.current
          );
        }
      }

      world.setKrakenShadow(krakenOut.shadowX, krakenOut.shadowZ, krakenOut.shadowOpacity);

      world.update(
        dt,
        sim.islands,
        playerContainer,
        snap.vel,
        snap.jetpackThrottle,
        snap.standingIslandId,
        snap.footY,
        blocked,
        nearBenchHit?.def.id ?? sittingBenchIdRef.current,
        () => {
          soundEngine.playMemoryUnlock(false);
          cozyAudio.playBirdCookPop(settingsRef.current.muted);
        },
        {
          onWingFlap: (wp) => cozyAudio.playBirdWingFlap(settingsRef.current.muted, wp, playerContainer.position),
          onDuckQuack: (wp) => cozyAudio.playDuckQuack(settingsRef.current.muted, wp, playerContainer.position),
          onChickChirp: (wp) => cozyAudio.playChickChirp(settingsRef.current.muted, wp, playerContainer.position),
          onCloudPoof: () => cozyAudio.playCloudPoof(settingsRef.current.muted),
        },
        camera
      );

      shadowRefreshAccum += dt;
      if (shadowRefreshAccum >= 0.065) {
        shadowRefreshAccum = 0;
        renderer.shadowMap.needsUpdate = true;
      }
      if (activeQ.bloom) composer.render();
      else renderer.render(scene, camera);
    };

    raf = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      window.removeEventListener('pointermove', onCanvasPointerMove);
      window.removeEventListener('pointerup', clearPointerFlight);
      window.removeEventListener('pointercancel', clearPointerFlight);
      scene.remove(cursorBeaconRing);
      cursorBeaconRing.geometry.dispose();
      cursorBeaconMat.dispose();
      jetAudio.dispose();
      cozyAudio.dispose();
      krakenRescue.dispose();
      krakenRescueRef.current = null;
      nightSyncFnRef.current = null;
      wetnessCtrl.dispose();
      playerRig.dispose();
      playerRigRef.current = null;
      composer.dispose();
      world.dispose();
      skyEnvTex?.dispose();
      skyDomeGeo.dispose();
      skyDomeMat.dispose();
      sim.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, [assetsReady, openPlatePresentation]);

  const rootCls = [
    'rpg-viewport-root',
    settings.highContrast ? 'rpg-hc' : '',
    settings.textScale === 'large' ? 'rpg-large-text' : '',
    settings.reducedMotion ? 'rpg-reduced-motion' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const v3LoaderLayout = (data?.customizationV2?.layout ?? {}) as {
    loaderNumberPosition?: LoaderNumberPosition;
    loaderNumberFont?: LoaderNumberFont;
  };
  const cachedLoader = readLoaderThemeCache();
  const v3NumberFlex = resolveLoaderFlexAlignment(
    v3LoaderLayout.loaderNumberPosition ?? cachedLoader.loaderNumberPosition
  );
  const v3NumberFont = resolveLoaderFontFamily(
    v3LoaderLayout.loaderNumberFont ?? cachedLoader.loaderNumberFont
  );

  return (
    <div
      className={rootCls}
      onContextMenu={(e) => {
        if ((e.target as HTMLElement)?.closest('.v34-gba-controls, .rpg-viewport-canvas-wrap, canvas')) {
          e.preventDefault();
        }
      }}
    >
      <div ref={mountRef} className="rpg-canvas-mount" />

      {!curtainDone && (
        <div
          className={`v34-cloud-curtain-root${cloudsReady ? ' clouds-ready' : ''}${curtainOpen ? ' is-opening' : ''}${v3MorphReady ? ' is-ready' : ''}`}
          aria-hidden={curtainOpen}
          onClick={() => {
            if (v3MorphReady && !curtainOpen) enterWorld();
          }}
        >
          <div className="v34-cloud-sky-veil" />
          {[LEFT_LOADING_CLOUDS, RIGHT_LOADING_CLOUDS].map((swarm, sIdx) => (
            <div key={sIdx} className={`v34-cloud-swarm ${sIdx === 0 ? 'left' : 'right'}`}>
              {swarm.map((cl) => {
                const t = easeOutCubic((smoothLoadPct - cl.enterAtPct) / cl.riseSpan);
                const riseOffsetVh = curtainOpen ? 0 : (1 - t) * 116;
                const commonStyle = {
                  left: `${cl.xPct}%`,
                  top: `${cl.targetTopPct}%`,
                  width: `${cl.widthPx}px`,
                  height: `${Math.round(cl.widthPx * cl.aspectRatio)}px`,
                  opacity: !cloudsReady || t <= 0.01 ? 0 : cl.opacity,
                  transitionDelay: curtainOpen ? `${cl.delayMs}ms` : '0ms',
                  transitionDuration: curtainOpen ? `${cl.durationMs}ms, 420ms` : '240ms, 220ms',
                  '--rise-y': `${riseOffsetVh.toFixed(2)}vh`,
                  '--drift-x': `${sIdx === 0 ? '-' : ''}${Math.round(98 * cl.driftMul)}vw`,
                } as React.CSSProperties;

                return (
                  <div
                    key={cl.id}
                    className={`v34-mini-cloud v34-real-cloud layer-${cl.depthLayer}`}
                    style={commonStyle}
                  >
                    <img
                      src={cl.textureUrl}
                      alt=""
                      decoding="sync"
                      loading="eager"
                      draggable={false}
                      className="v34-real-cloud-img"
                    />
                  </div>
                );
              })}
            </div>
          ))}
          <div
            className="v34-loading-center"
            style={{
              alignItems: v3NumberFlex.alignItems,
              justifyContent: v3NumberFlex.justifyContent,
            }}
          >
            <div
              className="v34-loading-slot"
              style={
                {
                  '--cloud-ride-vh': `${((1 - easeOutCubic(Math.min(1, smoothLoadPct / 100))) * 40).toFixed(2)}vh`,
                } as React.CSSProperties
              }
            >
              <img
                src={CLOUD_TEXTURE_URLS[0]}
                alt=""
                decoding="sync"
                loading="eager"
                draggable={false}
                className="v34-loading-perch-cloud"
              />
              <span
                className={`v34-loading-numeral${v3MorphReady ? ' morphed-out' : ''}`}
                style={{ fontFamily: v3NumberFont }}
                aria-hidden={v3MorphReady}
              >
                {Math.min(100, Math.round(smoothLoadPct))}
              </span>
              <button
                type="button"
                className={`v34-click-here-morph${v3MorphReady ? ' morphed-in' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (v3MorphReady) enterWorld();
                }}
                aria-label="Enter the floating islands world"
                tabIndex={v3MorphReady ? 0 : -1}
              >
                <img
                  src="/doodles/click-here.png"
                  alt="click here"
                  draggable={false}
                  className="v34-click-here-doodle"
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {assetsReady && curtainDone && !activePlate && (
        <PocketHud
          visitedPlates={saveState.visitedPlates}
          hoveredPlate={hoveredPlate}
          nearbyBench={nearbyBench}
          isSitting={Boolean(sittingBenchId)}
          standingIslandId={standingIslandId}
          jetpackThrottle={jetpackThrottleUi}
          muted={settings.muted}
          nightMode={isNightMode}
          qualityPreset={settings.qualityPreset}
          originVersion={data?.activeVersion || 'v2'}
          audioCaption={null}
          uiScale={settings.uiScale}
          tubLogoUrl={data?.customizationV2?.assets?.tubLogoUrl || data?.customization?.assets?.tubLogoUrl || ''}
          tubLogoText={data?.customizationV2?.copy?.tubLogoText || data?.customization?.copy?.tubLogoText || 'GK.'}
          devThrusterDiag={import.meta.env.DEV ? devThrusterDiag : null}
          onOpenPlate={openPlatePresentation}
          onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
          onToggleNightMode={() => setSettings((s) => ({ ...s, nightMode: !s.nightMode }))}
          onChangeQualityPreset={(preset) => setSettings((s) => ({ ...s, qualityPreset: preset }))}
          onOpenSettings={() => setSettingsOpen(true)}
          onTouchFly={(holding) => {
            if (holding) {
              if (!touchFlyHeldRef.current) {
                touchFlyPressedAtRef.current = performance.now();
                const wasAirborne = !playerGroundedRef.current;
                touchFlyStartedAirborneRef.current = wasAirborne;
                if (!wasAirborne) {
                  if (sittingBenchIdRef.current) standUpFromBench();
                  jumpSquatTimerRef.current = 0.16;
                  if (simRef.current?.triggerSingleJump()) {
                    soundEngine.playMenuClick();
                    landAnimTimerRef.current = 0;
                  }
                }
              }
              touchFlyHeldRef.current = true;
            } else {
              touchFlyHeldRef.current = false;
              touchFlyPressedAtRef.current = 0;
              touchFlyStartedAirborneRef.current = false;
            }
          }}
          onInteract={handleInteract}
          onTouchMove={(dx, dz) => {
            touchDirRef.current.x = dx;
            touchDirRef.current.z = dz;
          }}
        />
      )}

      {assetsReady && (
        <PocketV2Banner
          plateId={activePlate ?? 'profile'}
          data={data}
          loading={loading}
          error={error}
          visible={Boolean(activePlate) && presentationUiReady && Boolean(bannerRect) && !settingsOpen}
          bannerRect={bannerRect}
          nightMode={isNightMode}
          onSelectPlate={openPlatePresentation}
          onClose={closePlatePresentation}
        />
      )}

      {settingsOpen && (
        <PocketSettingsModal
          settings={settings}
          skinUrl={effectiveSkinUrl}
          skinOverlay={effectiveSkinOverlay}
          onChangeSkinUrl={(url) => setCustomSkinUrl(url)}
          onChangeSkinOverlay={(nextOv) => setCustomOverlay(nextOv)}
          onChange={setSettings}
          onResetSave={() => {
            const fresh = createFreshPocketSave();
            saveRef.current = fresh;
            setSaveState(fresh);
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {assetsReady && curtainDone && (
        <ViscousCursor
          enabled={Boolean((data?.customizationV2 as SiteCustomizationConfig | undefined)?.layout?.enableViscousCursor ?? true)}
          activeSlideId={activePlate || 'skies'}
          colors={(data?.customizationV2 as SiteCustomizationConfig | undefined)?.colors ?? DEFAULT_SITE_CUSTOMIZATION.colors}
          fallbackBgHex={isNightMode ? '#0f1a33' : '#117e91'}
        />
      )}
    </div>
  );
};

export default V3_4App;
