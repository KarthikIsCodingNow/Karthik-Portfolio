export type PocketQualityPreset = 'low' | 'medium' | 'high';

export type PocketPlateId =
  | 'profile'
  | 'projects'
  | 'certifications'
  | 'education'
  | 'skills'
  | 'resume';

export interface PocketSettings {
  textScale: 'normal' | 'large';
  uiScale: 0.9 | 1.0 | 1.15;
  highContrast: boolean;
  reducedMotion: boolean;
  captionsEnabled: boolean;
  muted: boolean;
  qualityPreset: PocketQualityPreset;
  nightMode?: boolean;
}

export interface PocketSaveState {
  saveVersion: 1;
  visitedPlates: PocketPlateId[];
}

export const POCKET_SAVE_KEY = 'portfolio_v3_4_six_islands_save_v1';
export const POCKET_SETTINGS_KEY = 'portfolio_v3_4_six_islands_settings_v1';

export function detectRecommendedQualityPreset(): PocketQualityPreset {
  if (typeof navigator === 'undefined') return 'medium';
  const cores = navigator.hardwareConcurrency ?? 4;
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const mobileViewport = typeof window !== 'undefined' && window.innerWidth < 768;
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  if (reducedMotion || cores <= 2 || mem < 4 || (mobileViewport && isMobileUa)) {
    return 'low';
  }
  if (cores >= 8 && mem >= 8 && !isMobileUa && !mobileViewport) {
    return 'high';
  }
  return 'medium';
}

export const DEFAULT_POCKET_SETTINGS: PocketSettings = {
  textScale: 'normal',
  uiScale: 1.0,
  highContrast: false,
  reducedMotion: false,
  captionsEnabled: true,
  muted: false,
  qualityPreset: 'medium',
  nightMode: false,
};

export function createFreshPocketSave(): PocketSaveState {
  return { saveVersion: 1, visitedPlates: [] };
}

export function loadPocketSave(): PocketSaveState {
  try {
    const raw = localStorage.getItem(POCKET_SAVE_KEY);
    if (!raw) return createFreshPocketSave();
    const p = JSON.parse(raw) as Partial<PocketSaveState>;
    const validIds = new Set<PocketPlateId>(['profile', 'projects', 'certifications', 'education', 'skills', 'resume']);
    return {
      saveVersion: 1,
      visitedPlates: Array.isArray(p.visitedPlates)
        ? p.visitedPlates.filter((id): id is PocketPlateId => validIds.has(id as PocketPlateId))
        : [],
    };
  } catch {
    return createFreshPocketSave();
  }
}

export function savePocketState(s: PocketSaveState): void {
  try {
    localStorage.setItem(POCKET_SAVE_KEY, JSON.stringify(s));
  } catch {
    // Ignore
  }
}

export function markPlateVisited(save: PocketSaveState, id: PocketPlateId): PocketSaveState {
  if (save.visitedPlates.includes(id)) return save;
  return { ...save, visitedPlates: [...save.visitedPlates, id] };
}

export function loadPocketSettings(): PocketSettings {
  const autoPreset = detectRecommendedQualityPreset();
  try {
    const raw = localStorage.getItem(POCKET_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_POCKET_SETTINGS, qualityPreset: autoPreset };
    const parsed = JSON.parse(raw) as Partial<PocketSettings>;
    return {
      ...DEFAULT_POCKET_SETTINGS,
      ...parsed,
      qualityPreset: parsed.qualityPreset ?? autoPreset,
    };
  } catch {
    return { ...DEFAULT_POCKET_SETTINGS, qualityPreset: autoPreset };
  }
}

export function savePocketSettings(s: PocketSettings): void {
  try {
    localStorage.setItem(POCKET_SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Ignore
  }
}

export function getPocketQualityConfig(preset: PocketQualityPreset, reducedMotion: boolean) {
  void reducedMotion;
  switch (preset) {
    case 'low':
      return { maxPixelRatio: 1.0, shadowSize: 512, bloom: false };
    case 'medium':
      return { maxPixelRatio: 1.25, shadowSize: 1024, bloom: false };
    case 'high':
    default:
      return { maxPixelRatio: 1.5, shadowSize: 1024, bloom: false };
  }
}
