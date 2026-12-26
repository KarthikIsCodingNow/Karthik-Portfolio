export type QualityPreset = 'low' | 'medium' | 'high';

export type RemappableAction =
  | 'jump'
  | 'interact'
  | 'dash'
  | 'sprint'
  | 'map'
  | 'lockCamera'
  | 'shieldAlt';

export interface AccessibilitySettings {
  keybinds: Record<RemappableAction, string>;
  mouseSensitivity: number;
  invertY: boolean;
  cameraDistance: number;
  toggleSprint: boolean;
  textScale: 'normal' | 'large';
  uiScale: 0.9 | 1.0 | 1.15;
  highContrast: boolean;
  reducedMotion: boolean;
  cameraShake: boolean;
  flashIntensity: number;
  masterVolume: number;
  sfxVolume: number;
  dialogueVolume: number;
  captionsEnabled: boolean;
  qualityPreset: QualityPreset;
  showPerfOverlay: boolean;
}

export const ACCESSIBILITY_STORAGE_KEY = 'portfolio_v3_3_accessibility_v1';

export const DEFAULT_ACCESSIBILITY_SETTINGS: AccessibilitySettings = {
  keybinds: {
    jump: 'Space',
    interact: 'KeyE',
    dash: 'KeyQ',
    sprint: 'ShiftLeft',
    map: 'KeyM',
    lockCamera: 'KeyC',
    shieldAlt: 'KeyV',
  },
  mouseSensitivity: 1.0,
  invertY: false,
  cameraDistance: 9.8,
  toggleSprint: false,
  textScale: 'normal',
  uiScale: 1.0,
  highContrast: false,
  reducedMotion: false,
  cameraShake: true,
  flashIntensity: 1.0,
  masterVolume: 0.85,
  sfxVolume: 1.0,
  dialogueVolume: 1.0,
  captionsEnabled: true,
  qualityPreset: 'high',
  showPerfOverlay: false,
};

export function loadAccessibilitySettings(): AccessibilitySettings {
  try {
    const raw = localStorage.getItem(ACCESSIBILITY_STORAGE_KEY);
    if (!raw) return DEFAULT_ACCESSIBILITY_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
    return {
      ...DEFAULT_ACCESSIBILITY_SETTINGS,
      ...parsed,
      keybinds: {
        ...DEFAULT_ACCESSIBILITY_SETTINGS.keybinds,
        ...(parsed.keybinds || {}),
      },
    };
  } catch {
    return DEFAULT_ACCESSIBILITY_SETTINGS;
  }
}

export function saveAccessibilitySettings(next: AccessibilitySettings): void {
  try {
    localStorage.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export interface QualityProfileConfig {
  maxPixelRatio: number;
  shadowMapSize: number;
  enableBloom: boolean;
  foliageDensity: number;
  particleBudget: number;
  npcFullDetailRadius: number;
}

export function getQualityProfileConfig(
  preset: QualityPreset,
  reducedMotion = false
): QualityProfileConfig {
  const bloomAllowed = !reducedMotion;
  switch (preset) {
    case 'low':
      return {
        maxPixelRatio: 1.0,
        shadowMapSize: 1024,
        enableBloom: false,
        foliageDensity: 0.5,
        particleBudget: 0.35,
        npcFullDetailRadius: 24,
      };
    case 'medium':
      return {
        maxPixelRatio: 1.5,
        shadowMapSize: 1024,
        enableBloom: false,
        foliageDensity: 0.78,
        particleBudget: 0.65,
        npcFullDetailRadius: 34,
      };
    case 'high':
    default:
      return {
        maxPixelRatio: 2.0,
        shadowMapSize: 2048,
        enableBloom: bloomAllowed,
        foliageDensity: 1.0,
        particleBudget: 1.0,
        npcFullDetailRadius: 48,
      };
  }
}

export function formatKeyCodeLabel(code: string): string {
  if (code === 'Space') return 'Space';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  return code;
}
