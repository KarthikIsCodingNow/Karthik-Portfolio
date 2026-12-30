import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Shuffle,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BUILTIN_SLIDE_BITMAP_ICONS,
  DEFAULT_ACHIEVEMENTS,
  DEFAULT_ANIMATION_PRESETS,
  DEFAULT_BUILTIN_SLIDE_DOODLES,
  DEFAULT_HANDDRAWN_BALL_LOGOS,
  DEFAULT_HANDDRAWN_BALL_SPRITES,
  DEFAULT_HERO_NAME_DRAWINGS,
  DEFAULT_SLIDE_ORDER,
  DOODLE_ASSET_CATALOG,
  resolveBuiltinSlideDefaults,
  type AchievementItem,
  type ArchivedSlideRecord,
  type BuiltinSlideId,
  type CustomSlideItem,
  type SiteCustomizationConfig,
  type SlideIconId,
  type SlideId,
  type SlideMetaConfig,
  type SlideVisualElement,
  type ThemePresetId,
} from '../shared/customization';
import { PixelBitmapIcon } from '../components/PixelBitmapIcon';
import { SlideDoodleLayer } from '../components/SlideDoodleLayer';
import { SlideIconGlyph, SlidePresetDecoration } from '../components/SlideVisualDecoration';
import { PortfolioLoaderScreen } from '../../components/PortfolioLoaderScreen';
import { apiRequest } from '../lib/api';
import {
  applyCustomizationTokens,
  CUSTOMIZER_CATALOG,
  DEFAULT_SITE_CUSTOMIZATION,
  getV2CustomizationCssVars,
  THEME_PRESETS,
} from '../lib/customization';
import type { AdminOverviewResponse, IslandSectionItem } from '../lib/types';
import { renderStickerWithContrastOutline } from '../lib/stickerHalo';
import { bakeSkillLogoSpriteSheet } from '../lib/sphereLogoBake';
import { clampWithRubberBand } from '../lib/physicalResistance';
import { extractWallpaperPalette } from '../lib/wallpaperPalette';
import { CustomizerPreview } from './CustomizerPreview';
import { HomePage as V2LiveHomePage } from '../pages/HomePage';
import {
  AI_MINECRAFT_SKIN_PROMPT,
  createBlankUvTemplateDataUrl,
  createDefaultSkinDataUrl,
} from '../../v3_4/world/minecraftPlayerRig';
import {
  AdminFloatingSaveBar,
  type SavedVersionItem,
} from '../../components/AdminFloatingSaveBar';
import {
  AdminLivePreviewFrame,
  PreviewViewportMode,
} from '../../components/AdminLivePreviewFrame';
import { ClipboardFileZone } from '../../components/ClipboardFileZone';

interface CustomizerViewProps {
  customization: SiteCustomizationConfig;
  overviewData?: AdminOverviewResponse | null;
  onRefresh: () => Promise<void>;
  onFeedback: (msg: string, isError?: boolean) => void;
  previewOpen?: boolean;
  onTogglePreview?: (open: boolean) => void;
}

const CATEGORIES = [
  { id: 'all', label: 'All Settings' },
  { id: 'game', label: 'Game (V3)' },
  { id: 'theme', label: 'Themes' },
  { id: 'turntable', label: 'Turntable & Cards' },
  { id: 'colors', label: 'Palette' },
  { id: 'typography', label: 'Typography' },
  { id: 'copy', label: 'Copy' },
  { id: 'links', label: 'Links' },
  { id: 'skills', label: 'Skills' },
  { id: 'layout', label: 'UI Controls' },
  { id: 'media', label: 'Media' },
] as const;

const ICON_OPTIONS: { value: SlideIconId; label: string }[] = [
  { value: 'none', label: 'No Icon' },
  { value: 'layers', label: 'Layers' },
  { value: 'code', label: 'Code' },
  { value: 'cpu', label: 'AI / CPU' },
  { value: 'award', label: 'Award / Credential' },
  { value: 'file', label: 'Document / Resume' },
  { value: 'terminal', label: 'Terminal' },
  { value: 'sparkles', label: 'Sparkles' },
  { value: 'globe', label: 'Globe' },
  { value: 'briefcase', label: 'Work / Briefcase' },
  { value: 'mail', label: 'Contact / Mail' },
];

const ELEMENT_OPTIONS: { value: SlideVisualElement; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'circle', label: 'Accent Circle' },
  { value: 'spheres', label: 'Floating Spheres' },
  { value: 'lines', label: 'Architectural Lines' },
  { value: 'ring', label: 'Concentric Ring' },
  { value: 'pixel', label: 'Pixel Emblem' },
];

const SLIDE_LABELS: Record<SlideId, string> = {
  bio: '01. Bio Specimen',
  experience: '02. Work Experience',
  projects: '03. Projects',
  academics: '04. Academics',
  credentials: '05. Credentials',
  skills: '06. Skills & Achievements',
  resume: '07. Resume',
  contact: '08. Contact',
  manifesto: '09. Manifesto',
};

function getAtPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in acc) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

function setAtPath(obj: SiteCustomizationConfig, path: string, value: unknown): SiteCustomizationConfig {
  const parts = path.split('.');
  const clone = structuredClone(obj) as unknown as Record<string, unknown>;
  let cursor = clone;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    cursor[k] = { ...(cursor[k] as Record<string, unknown>) };
    cursor = cursor[k] as Record<string, unknown>;
  }
  cursor[parts[parts.length - 1]] = value;
  return clone as unknown as SiteCustomizationConfig;
}

export function CustomizerView({
  customization,
  overviewData,
  onRefresh,
  onFeedback,
  previewOpen: controlledPreviewOpen,
  onTogglePreview,
}: CustomizerViewProps) {
  const [searchParams] = useSearchParams();
  const [draft, setDraft] = useState<SiteCustomizationConfig>(customization);
  const [islandDrafts, setIslandDrafts] = useState<IslandSectionItem[]>(
    () => structuredClone(overviewData?.islandSections ?? [])
  );
  const [activeCategory, setActiveCategory] = useState<string>(
    searchParams.get('category') || 'all'
  );
  const [filterText, setFilterText] = useState(searchParams.get('q') || '');
  const [dragSlideIdx, setDragSlideIdx] = useState<number | null>(null);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [editingV3SlideId, setEditingV3SlideId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [skinPromptCopied, setSkinPromptCopied] = useState(false);
  const [undoStack, setUndoStack] = useState<
    Array<{ config: SiteCustomizationConfig; islands: IslandSectionItem[] }>
  >([]);
  const [redoStack, setRedoStack] = useState<
    Array<{ config: SiteCustomizationConfig; islands: IslandSectionItem[] }>
  >([]);
  const [localPreviewOpen, setLocalPreviewOpen] = useState(true);
  const previewOpen = controlledPreviewOpen ?? localPreviewOpen;
  const setPreviewOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(previewOpen) : next;
    setLocalPreviewOpen(resolved);
    onTogglePreview?.(resolved);
  };
  const [previewViewport, setPreviewViewport] =
    useState<PreviewViewportMode>('desktop');
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);
  const [previewIntro, setPreviewIntro] = useState(false);
  const [previewLoader, setPreviewLoader] = useState(false);
  const [previewLoaderPct, setPreviewLoaderPct] = useState(64);
  const [versions, setVersions] = useState<SavedVersionItem[]>([]);

  useEffect(() => {
    let alive = true;
    apiRequest<{ versions: SavedVersionItem[] }>('/api/admin/snapshots')
      .then((res) => {
        if (alive && Array.isArray(res.versions)) setVersions(res.versions);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const handleSaveVersion = async (tag: string) => {
    setSaving(true);
    try {
      const res = await apiRequest<{ versions: SavedVersionItem[] }>('/api/admin/snapshots', {
        method: 'POST',
        body: JSON.stringify({ versionTag: tag }),
      });
      if (Array.isArray(res.versions)) setVersions(res.versions);
      onFeedback(`Saved version snapshot v${tag}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to save version', true);
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreVersion = async (tag: string) => {
    setSaving(true);
    try {
      await apiRequest('/api/admin/snapshots/restore', {
        method: 'POST',
        body: JSON.stringify({ versionTag: tag }),
      });
      await onRefresh();
      onFeedback(`Restored portfolio state to v${tag}.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Unable to restore version', true);
    } finally {
      setSaving(false);
    }
  };

  const isDirty = useMemo(
    () =>
      JSON.stringify(draft) !== JSON.stringify(customization) ||
      JSON.stringify(islandDrafts) !== JSON.stringify(overviewData?.islandSections ?? []),
    [draft, customization, islandDrafts, overviewData?.islandSections]
  );

  const previewSlides = useMemo(
    () => (draft.layout.slideOrder?.length >= 2 ? draft.layout.slideOrder : DEFAULT_SLIDE_ORDER),
    [draft.layout.slideOrder]
  );
  const portraitDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const [newSlide, setNewSlide] = useState<{
    label: string;
    title: string;
    body: string;
    accentColor: string;
    bgColor: string;
    icon: SlideIconId;
    element: SlideVisualElement;
    linkUrl: string;
  }>({
    label: '',
    title: '',
    body: '',
    accentColor: '#171717',
    bgColor: '',
    icon: 'sparkles',
    element: 'spheres',
    linkUrl: '',
  });

  useEffect(() => {
    const merged: SiteCustomizationConfig = {
      ...customization,
      layout: {
        ...customization.layout,
        slideOrder:
          customization.layout.slideOrder?.length >= 2
            ? customization.layout.slideOrder
            : [...DEFAULT_SLIDE_ORDER],
      },
    };
    setDraft(merged);
    setIslandDrafts(structuredClone(overviewData?.islandSections ?? []));
    applyCustomizationTokens(merged);
  }, [customization, overviewData?.islandSections]);

  useEffect(() => {
    const cat = searchParams.get('category');
    const q = searchParams.get('q');
    if (cat) setActiveCategory(cat);
    if (q !== null) setFilterText(q);
  }, [searchParams]);

  const updateDraft = (next: SiteCustomizationConfig, opts?: { skipHistory?: boolean }) => {
    if (!opts?.skipHistory) {
      setUndoStack((prev) => [
        ...prev.slice(-49),
        { config: draft, islands: structuredClone(islandDrafts) },
      ]);
      setRedoStack([]);
    }
    setDraft(next);
    applyCustomizationTokens(next);
  };

  const updateIslandDraft = (islandKey: string, patch: Partial<IslandSectionItem>) => {
    setUndoStack((prev) => [
      ...prev.slice(-49),
      { config: draft, islands: structuredClone(islandDrafts) },
    ]);
    setRedoStack([]);
    setIslandDrafts((prev) =>
      prev.map((isl) => (isl.island_key === islandKey ? { ...isl, ...patch } : isl))
    );
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1]!;
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [
      ...s.slice(-49),
      { config: draft, islands: structuredClone(islandDrafts) },
    ]);
    setDraft(prev.config);
    setIslandDrafts(prev.islands);
    applyCustomizationTokens(prev.config);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1]!;
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [
      ...s.slice(-49),
      { config: draft, islands: structuredClone(islandDrafts) },
    ]);
    setDraft(next.config);
    setIslandDrafts(next.islands);
    applyCustomizationTokens(next.config);
  };

  const applyPreset = (presetId: ThemePresetId) => {
    const preset = THEME_PRESETS[presetId];
    updateDraft({
      ...draft,
      themePreset: presetId,
      colors: { ...preset.colors },
    });
  };

  const moveSlide = (from: number, to: number) => {
    const current = [...(draft.layout.slideOrder || DEFAULT_SLIDE_ORDER)];
    if (to < 0 || to >= current.length || from === to) return;
    const [picked] = current.splice(from, 1);
    current.splice(to, 0, picked);
    updateDraft(setAtPath(draft, 'layout.slideOrder', current));
  };

  const deleteSlide = (idx: number) => {
    const current = [...(draft.layout.slideOrder || DEFAULT_SLIDE_ORDER)];
    if (current.length <= 2) return;
    const [removed] = current.splice(idx, 1);
    if (!removed) return;
    const customMatch = (draft.layout.customSlides ?? []).find((c) => c.id === removed);
    const metaSnap = (draft.layout.slideMeta ?? {})[removed];
    const slideKind: 'custom' | 'builtin' =
      customMatch || removed.startsWith('custom-') ? 'custom' : 'builtin';
    const nextArchive: ArchivedSlideRecord[] = [
      {
        id: removed,
        deletedAt: new Date().toISOString(),
        kind: slideKind,
        previousIndex: idx,
        ...(metaSnap ? { meta: metaSnap } : {}),
        ...(customMatch ? { customSlide: customMatch } : {}),
      },
      ...(draft.layout.archivedSlides ?? []).filter((a) => a.id !== removed),
    ].slice(0, 40);
    const nextCustomSlides = (draft.layout.customSlides ?? []).filter((c) => c.id !== removed);
    if (editingSlideId === removed) setEditingSlideId(null);
    updateDraft({
      ...draft,
      layout: {
        ...draft.layout,
        slideOrder: current,
        customSlides: nextCustomSlides,
        archivedSlides: nextArchive,
      },
    });
    onFeedback(`Moved slide "${metaSnap?.label || customMatch?.label || removed}" to the Soft-Delete Archive Vault (recoverable anytime).`);
  };

  const restoreArchivedSlide = (record: ArchivedSlideRecord) => {
    const current = [...(draft.layout.slideOrder || DEFAULT_SLIDE_ORDER)];
    if (current.includes(record.id) || current.length >= 16) return;
    const insertAt = Math.min(current.length, Math.max(0, record.previousIndex ?? current.length));
    current.splice(insertAt, 0, record.id);
    const nextCustomSlides = record.customSlide
      ? [
          ...(draft.layout.customSlides ?? []).filter((c) => c.id !== record.id),
          record.customSlide,
        ]
      : draft.layout.customSlides ?? [];
    const nextSlideMeta = record.meta
      ? { ...(draft.layout.slideMeta ?? {}), [record.id]: record.meta }
      : draft.layout.slideMeta ?? {};
    const nextArchive = (draft.layout.archivedSlides ?? []).filter((a) => a.id !== record.id);
    updateDraft({
      ...draft,
      layout: {
        ...draft.layout,
        slideOrder: current,
        customSlides: nextCustomSlides,
        slideMeta: nextSlideMeta,
        archivedSlides: nextArchive,
      },
    });
    onFeedback(`Restored slide "${record.meta?.label || record.customSlide?.label || record.id}" with all its elements.`);
  };

  const restoreBuiltinSlide = (sid: SlideId) => {
    const archivedMatch = (draft.layout.archivedSlides ?? []).find((a) => a.id === sid);
    if (archivedMatch) {
      restoreArchivedSlide(archivedMatch);
      return;
    }
    const current = [...(draft.layout.slideOrder || DEFAULT_SLIDE_ORDER)];
    if (current.includes(sid) || current.length >= 16) return;
    updateDraft(setAtPath(draft, 'layout.slideOrder', [...current, sid]));
  };

  const handleAddCustomSlide = () => {
    const title = newSlide.title.trim();
    const label = newSlide.label.trim() || title;
    if (!title) return;
    const current = [...(draft.layout.slideOrder || DEFAULT_SLIDE_ORDER)];
    if (current.length >= 16) return;
    const id = `custom-${Date.now().toString(36)}`;
    const item: CustomSlideItem = {
      id,
      label,
      title,
      body: newSlide.body.trim(),
      accentColor: /^#[0-9a-fA-F]{6}$/.test(newSlide.accentColor) ? newSlide.accentColor : '#171717',
      bgColor: /^#[0-9a-fA-F]{6}$/.test(newSlide.bgColor) ? newSlide.bgColor : '',
      icon: newSlide.icon,
      element: newSlide.element,
      linkUrl: newSlide.linkUrl.trim(),
    };
    updateDraft({
      ...draft,
      layout: {
        ...draft.layout,
        slideOrder: [...current, id],
        customSlides: [...(draft.layout.customSlides ?? []), item],
      },
    });
    setNewSlide({
      label: '',
      title: '',
      body: '',
      accentColor: '#171717',
      bgColor: '',
      icon: 'sparkles',
      element: 'spheres',
      linkUrl: '',
    });
  };

  const builtinDefaults = useMemo(
    () => resolveBuiltinSlideDefaults(draft),
    [draft]
  );

  const getSlideMeta = (sid: string): SlideMetaConfig => {
    const customMatch = (draft.layout.customSlides ?? []).find((c) => c.id === sid);
    const metaMatch = (draft.layout.slideMeta ?? {})[sid] ?? {};
    if (customMatch) {
      return {
        ...metaMatch,
        label: metaMatch.label ?? customMatch.label,
        title: metaMatch.title ?? customMatch.title,
        description: metaMatch.description ?? customMatch.body,
        icon: metaMatch.icon ?? customMatch.icon ?? 'none',
        bgColor: metaMatch.bgColor ?? customMatch.bgColor ?? '',
        accentColor: metaMatch.accentColor ?? customMatch.accentColor,
        element: metaMatch.element ?? customMatch.element ?? 'none',
      };
    }
    const def = builtinDefaults[sid as BuiltinSlideId];
    if (def) {
      const useHanddrawnTheme = draft.layout.useHanddrawnTheme ?? true;
      const defDoodle = DEFAULT_BUILTIN_SLIDE_DOODLES[sid as BuiltinSlideId];
      const useDefaultDoodle =
        useHanddrawnTheme &&
        metaMatch.useHanddrawnArt !== false &&
        metaMatch.doodleUrl === undefined &&
        Boolean(defDoodle);
      return {
        ...metaMatch,
        ...(useDefaultDoodle && defDoodle
          ? {
              doodleUrl: defDoodle.doodleUrl,
              doodleX: metaMatch.doodleX ?? defDoodle.doodleX,
              doodleY: metaMatch.doodleY ?? defDoodle.doodleY,
              doodleScale: metaMatch.doodleScale ?? defDoodle.doodleScale,
              doodleRotation: metaMatch.doodleRotation ?? defDoodle.doodleRotation,
            }
          : {}),
        label: metaMatch.label ?? def.label,
        title: metaMatch.title ?? def.title,
        description: metaMatch.description ?? def.description,
        icon: metaMatch.icon ?? def.icon,
        bgColor: metaMatch.bgColor ?? def.bgColor,
        accentColor: metaMatch.accentColor ?? def.accentColor,
        element: metaMatch.element ?? def.element,
      };
    }
    return metaMatch;
  };

  const handleSlideDoodleUpload = async (sid: string, file: File) => {
    try {
      const fd = new FormData();
      fd.set('kind', 'slideDoodle');
      fd.set('file', file);
      const resp = await apiRequest<{ url: string }>(
        '/api/admin/v2/site-asset',
        { method: 'POST', body: fd }
      );
      const currentMeta = getSlideMeta(sid);
      updateSlideMeta(sid, {
        doodleUrl: resp.url,
        doodleAsIcon: currentMeta.doodleAsIcon ?? true,
        doodleX: currentMeta.doodleX ?? 50,
        doodleY: currentMeta.doodleY ?? 50,
        doodleScale: currentMeta.doodleScale ?? 1,
        doodleRotation: currentMeta.doodleRotation ?? 0,
        doodleColor: currentMeta.doodleColor || draft.colors.inkColor,
        doodleUseTint: currentMeta.doodleUseTint ?? false,
      });
      const idx = previewSlides.indexOf(sid);
      if (idx >= 0) {
        setPreviewIntro(false);
        setPreviewSlideIdx(idx);
      }
      onFeedback('Slide PNG doodle uploaded! Drag it anywhere in the preview or adjust sliders below.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Slide PNG doodle upload failed', true);
    }
  };

  const updateSlideMeta = (sid: string, patch: Partial<SlideMetaConfig>) => {
    const prevMap = draft.layout.slideMeta ?? {};
    const nextMeta = { ...(prevMap[sid] ?? {}), ...patch };
    const nextCustomSlides = (draft.layout.customSlides ?? []).map((cs) =>
      cs.id === sid
        ? {
            ...cs,
            ...(patch.label !== undefined ? { label: patch.label || cs.label } : {}),
            ...(patch.title !== undefined ? { title: patch.title || cs.title } : {}),
            ...(patch.description !== undefined ? { body: patch.description } : {}),
            ...(patch.icon !== undefined ? { icon: patch.icon } : {}),
            ...(patch.bgColor !== undefined ? { bgColor: patch.bgColor } : {}),
            ...(patch.accentColor !== undefined && /^#[0-9a-fA-F]{6}$/.test(patch.accentColor)
              ? { accentColor: patch.accentColor }
              : {}),
            ...(patch.element !== undefined ? { element: patch.element } : {}),
          }
        : cs
    );
    updateDraft({
      ...draft,
      layout: {
        ...draft.layout,
        slideMeta: { ...prevMap, [sid]: nextMeta },
        customSlides: nextCustomSlides,
      },
    });
  };

  const getV3SlideMeta = (sid: string): SlideMetaConfig => {
    const baseMeta = getSlideMeta(sid);
    const v3Ov = (draft.layout.v3SlideMeta ?? {})[sid];
    return v3Ov ? { ...baseMeta, ...v3Ov } : baseMeta;
  };

  const updateV3SlideMeta = (sid: string, patch: Partial<SlideMetaConfig>) => {
    const prevMap = draft.layout.v3SlideMeta ?? {};
    const nextMeta = { ...(prevMap[sid] ?? {}), ...patch };
    updateDraft({
      ...draft,
      layout: {
        ...draft.layout,
        v3SlideMeta: { ...prevMap, [sid]: nextMeta },
      },
    });
  };

  const filteredCatalog = useMemo(() => {
    const tokens = filterText
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return CUSTOMIZER_CATALOG.filter((entry) => {
      if (activeCategory !== 'all' && entry.category !== activeCategory) return false;
      if (tokens.length === 0) return true;
      const searchable = [
        entry.id,
        entry.label,
        entry.description,
        entry.path,
        entry.category,
        ...entry.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((tok) => searchable.includes(tok));
    });
  }, [activeCategory, filterText]);

  const bakeUnbakedLogosInConfig = async (
    config: SiteCustomizationConfig
  ): Promise<SiteCustomizationConfig> => {
    const logos = config.assets.skillLogos ?? [];
    const existingBaked = { ...(config.assets.bakedSkillLogos ?? {}) };
    let changed = false;

    for (const rawUrl of logos) {
      if (!rawUrl || existingBaked[rawUrl]) continue;
      try {
        const bakedFile = await bakeSkillLogoSpriteSheet(rawUrl, 'skill-logo');
        const fd = new FormData();
        fd.set('kind', 'bakedSkillLogo');
        fd.set('sourceUrl', rawUrl);
        fd.set('file', bakedFile);
        const resp = await apiRequest<{ url: string; customization: SiteCustomizationConfig }>(
          '/api/admin/v2/site-asset',
          { method: 'POST', body: fd }
        );
        existingBaked[rawUrl] = resp.url;
        changed = true;
      } catch {
        // Ignore individual logo bake failure so save still proceeds
      }
    }

    if (!changed) return config;
    return {
      ...config,
      assets: {
        ...config.assets,
        bakedSkillLogos: existingBaked,
      },
    };
  };

  const executeSave = async () => {
    setConfirmPublishOpen(false);
    setSaving(true);
    try {
      const preparedDraft = await bakeUnbakedLogosInConfig(draft);
      if (preparedDraft !== draft) {
        updateDraft(preparedDraft, { skipHistory: true });
      }
      await apiRequest('/api/admin/v2/customization', {
        method: 'PUT',
        body: JSON.stringify(preparedDraft),
      });
      const origIslands = overviewData?.islandSections ?? [];
      for (const isl of islandDrafts) {
        const orig = origIslands.find((o) => o.island_key === isl.island_key);
        if (!orig || JSON.stringify(orig) !== JSON.stringify(isl)) {
          await apiRequest(`/api/admin/islands/${isl.island_key}`, {
            method: 'PATCH',
            body: JSON.stringify({
              title: isl.title,
              subtitle: isl.subtitle,
              plateLabel: isl.plate_label,
              overviewSummary: isl.overview_summary,
              detailNotes: isl.detail_notes,
              published: isl.published ?? 1,
            }),
          });
        }
      }
      await onRefresh();
      onFeedback('Site & Game customization changes saved and published live.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Save failed', true);
    } finally {
      setSaving(false);
    }
  };

  const handleSave = () => {
    setConfirmPublishOpen(true);
  };

  const handleReset = () => {
    const resetDraft: SiteCustomizationConfig = {
      ...structuredClone(DEFAULT_SITE_CUSTOMIZATION),
      assets: {
        ...structuredClone(DEFAULT_SITE_CUSTOMIZATION.assets),
        portraitUrl: draft.assets.portraitUrl,
        portraitLinkUrl: draft.assets.portraitLinkUrl,
        experienceImageUrl: draft.assets.experienceImageUrl,
        srmLogoUrl: draft.assets.srmLogoUrl,
        interLogoUrl: draft.assets.interLogoUrl,
        schoolLogoUrl: draft.assets.schoolLogoUrl,
        semesterLogoUrls: draft.assets.semesterLogoUrls,
        skillLogos: draft.assets.skillLogos,
        bakedSkillLogos: draft.assets.bakedSkillLogos,
      },
    };
    updateDraft(resetDraft);
    onFeedback('Draft reset to defaults (not published yet — click Save Customization to publish).');
  };

  const handleAssetUpload = async (
    kind:
      | 'portrait'
      | 'banner'
      | 'resumePdf'
      | 'tubLogo'
      | 'backgroundWallpaper'
      | 'v3Skin'
      | 'v3BgSpring'
      | 'v3BgRainy'
      | 'v3BgFall'
      | 'v3BgSnow'
      | 'v3BgSummer'
      | 'v3BgNight',
    file: File
  ) => {
    try {
      let uploadFile = file;
      if (kind === 'portrait') {
        uploadFile = await renderStickerWithContrastOutline(file, draft.colors.accentColor);
      }
      const fd = new FormData();
      fd.set('kind', kind);
      fd.set('file', uploadFile);
      const resp = await apiRequest<{ url: string; customization: SiteCustomizationConfig }>(
        '/api/admin/v2/site-asset',
        { method: 'POST', body: fd }
      );
      let nextCustomization = resp.customization;
      if (kind === 'backgroundWallpaper') {
        try {
          const matchedColors = await extractWallpaperPalette(file);
          nextCustomization = {
            ...nextCustomization,
            colors: matchedColors,
          };
          const saved = await apiRequest<{ customization: SiteCustomizationConfig }>(
            '/api/admin/v2/customization',
            {
              method: 'PUT',
              body: JSON.stringify(nextCustomization),
            }
          );
          nextCustomization = saved.customization;
        } catch {
          // Keep uploaded wallpaper even if palette sampling fails
        }
      }
      updateDraft({
        ...draft,
        assets: { ...draft.assets, ...nextCustomization.assets },
      });
      onFeedback(
        kind === 'portrait'
          ? 'Rendered contrast outline halo and updated portrait sticker.'
          : kind === 'backgroundWallpaper'
          ? 'Uploaded background wallpaper and matched theme & ball colors automatically.'
          : kind === 'v3Skin'
          ? 'Uploaded 64×64 V3 player skin PNG to server assets.'
          : `Uploaded ${kind} asset to draft.`
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Asset upload failed', true);
    }
  };

  const handleMatchWallpaperColors = async () => {
    const wpUrl = draft.assets.backgroundWallpaperUrl;
    if (!wpUrl) return;
    try {
      const matchedColors = await extractWallpaperPalette(wpUrl);
      const next = { ...draft, colors: matchedColors };
      updateDraft(next);
      onFeedback('Matched site palette & sphere colors to your wallpaper. Click Save Customization to publish.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Could not extract wallpaper colors', true);
    }
  };

  const handleSkillLogosUpload = async (files: FileList | File[]) => {
    try {
      let latestConfig = draft;
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.set('kind', 'skillLogo');
        fd.set('file', file);
        const resp = await apiRequest<{ url: string; customization: SiteCustomizationConfig }>(
          '/api/admin/v2/site-asset',
          { method: 'POST', body: fd }
        );
        latestConfig = resp.customization;

        // Pre-render 3D spherical sprite sheet right here in Admin and store alongside raw logo
        try {
          const bakedFile = await bakeSkillLogoSpriteSheet(file, file.name);
          const bakeFd = new FormData();
          bakeFd.set('kind', 'bakedSkillLogo');
          bakeFd.set('sourceUrl', resp.url);
          bakeFd.set('file', bakedFile);
          const bakedResp = await apiRequest<{ url: string; customization: SiteCustomizationConfig }>(
            '/api/admin/v2/site-asset',
            { method: 'POST', body: bakeFd }
          );
          latestConfig = bakedResp.customization;
        } catch {
          // Keep raw logo even if baking fails
        }
      }
      updateDraft({
        ...draft,
        assets: { ...draft.assets, ...latestConfig.assets },
      });
      onFeedback(`Uploaded & pre-baked ${files.length} skill logo(s) for 2D/3D spheres.`);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Skill logo upload failed', true);
    }
  };

  const handleBakeExistingLogos = async () => {
    setSaving(true);
    try {
      const next = await bakeUnbakedLogosInConfig({
        ...draft,
        assets: { ...draft.assets, bakedSkillLogos: {} },
      });
      updateDraft({
        ...draft,
        assets: { ...draft.assets, ...next.assets },
      });
      onFeedback('Pre-baked 3D spherical logo textures for all uploaded skill logos.');
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : 'Logo baking failed', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={previewOpen ? 'admin-customizer-split' : ''}>
      {previewOpen && (
        <div className="admin-customizer-preview-sticky">
          <AdminLivePreviewFrame
            title="V2 // 1:1 LIVE TURNTABLE PREVIEW"
            viewport={previewViewport}
            onViewportChange={setPreviewViewport}
            expanded={previewExpanded}
            onToggleExpand={() => setPreviewExpanded((prev) => !prev)}
            cssVars={getV2CustomizationCssVars(draft)}
            toolbarExtra={
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewLoader((prev) => !prev);
                    setPreviewIntro(false);
                  }}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '9999px',
                    border: '1px solid rgba(255,255,255,0.25)',
                    background: previewLoader ? '#38bdf8' : 'transparent',
                    color: previewLoader ? '#09090b' : '#f8fafc',
                    cursor: 'pointer',
                    font: 'inherit',
                    fontWeight: 700,
                  }}
                >
                  {previewLoader ? 'Exit Loader' : 'Loader Preview'}
                </button>
                {previewLoader && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#e2e8f0', fontSize: '0.68rem', paddingInline: 4 }}>
                    <span>{previewLoaderPct}%</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={previewLoaderPct}
                      onChange={(e) => setPreviewLoaderPct(Number(e.target.value))}
                      style={{ width: 68 }}
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPreviewLoader(false);
                    setPreviewIntro((prev) => !prev);
                  }}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '9999px',
                    border: '1px solid rgba(255,255,255,0.25)',
                    background: previewIntro && !previewLoader ? '#f59e0b' : 'transparent',
                    color: previewIntro && !previewLoader ? '#09090b' : '#f8fafc',
                    cursor: 'pointer',
                    font: 'inherit',
                    fontWeight: 700,
                  }}
                >
                  {previewIntro && !previewLoader ? 'Hide Intro Tub' : 'Darkroom Intro'}
                </button>
                {previewSlides.map((sid, idx) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      setPreviewLoader(false);
                      setPreviewIntro(false);
                      setPreviewSlideIdx(idx);
                    }}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '9999px',
                      border: '1px solid rgba(255,255,255,0.2)',
                      background:
                        !previewIntro && !previewLoader && previewSlideIdx === idx
                          ? '#ffffff'
                          : 'rgba(255,255,255,0.06)',
                      color:
                        !previewIntro && !previewLoader && previewSlideIdx === idx ? '#09090b' : '#e2e8f0',
                      cursor: 'pointer',
                      font: 'inherit',
                      textTransform: 'uppercase',
                    }}
                  >
                    {idx + 1}. {sid.replace(/^custom-.*/, 'Custom')}
                  </button>
                ))}
              </div>
            }
          >
            {(virtualSize) => (
              <div
                data-preview-viewport={previewViewport}
                style={{
                  width: `${virtualSize.width}px`,
                  height: `${virtualSize.height}px`,
                  position: 'relative',
                }}
              >
                {previewLoader ? (
                  <PortfolioLoaderScreen
                    variant="ballpit"
                    previewOverride={{
                      pct: previewLoaderPct,
                      palette: {
                        bg: draft.colors.bgColor,
                        ink: draft.colors.inkColor,
                        accent: draft.colors.accentColor,
                        surface: draft.colors.surfaceColor,
                        spherePalette: [
                          draft.colors.ballPrimaryColor,
                          draft.colors.ballSecondaryColor,
                          draft.colors.ballAccentColor,
                          draft.colors.accentColor,
                        ].filter(Boolean),
                        version: 'v2',
                        v2LoaderMode: draft.layout.v2LoaderMode ?? 'liquid',
                        loaderNumberPosition: draft.layout.loaderNumberPosition ?? 'center',
                        loaderNumberPlacement: draft.layout.loaderNumberPlacement ?? 'bottom-right',
                        loaderNumberFont: draft.layout.loaderNumberFont ?? 'helvetica',
                        loaderShowLogoAnimation: draft.layout.loaderShowLogoAnimation ?? true,
                        loaderWaterBlurPx: draft.layout.loaderWaterBlurPx ?? 1.8,
                        loaderNumberSizePx: draft.layout.loaderNumberSizePx ?? 216,
                        loaderNumberRotation: draft.layout.loaderNumberRotation ?? 0,
                        loaderNumberColor: draft.layout.loaderNumberColor ?? '',
                        loaderBgColor: draft.colors.loaderBgColor ?? '',
                        loaderLogoUrl: draft.layout.loaderLogoUrl ?? '/doodles/logo-animation.png',
                        loaderLogoScale: draft.layout.loaderLogoScale ?? 1,
                        loaderLogoRotation: draft.layout.loaderLogoRotation ?? 0,
                        loaderLogoColor: draft.layout.loaderLogoColor ?? '',
                        loaderLogoX: draft.layout.loaderLogoX ?? 50,
                        loaderLogoY: draft.layout.loaderLogoY ?? 48,
                        loaderCaptionText: draft.layout.loaderCaptionText ?? 'all elements are hand-drawn',
                        loaderCaptionPlacement: draft.layout.loaderCaptionPlacement ?? 'bottom-center',
                        loaderCaptionFont: draft.layout.loaderCaptionFont ?? 'helvetica',
                        loaderCaptionSizePx: draft.layout.loaderCaptionSizePx ?? 13,
                        loaderCaptionRotation: draft.layout.loaderCaptionRotation ?? 0,
                        loaderCaptionColor: draft.layout.loaderCaptionColor ?? '',
                        useHanddrawnBalls: draft.layout.useHanddrawnBalls ?? true,
                        customBallSprites: draft.assets.customBallSprites,
                      },
                      onMoveLogo: (nx, ny) =>
                        updateDraft({
                          ...draft,
                          layout: { ...draft.layout, loaderLogoX: nx, loaderLogoY: ny },
                        }),
                    }}
                  />
                ) : (
                  <V2LiveHomePage
                    previewProps={{
                      data: {
                        activeVersion: 'v2',
                        profile: overviewData?.profile ?? null,
                        cgpaHistory: overviewData?.cgpaHistory ?? [],
                        certificates: overviewData?.certificates ?? [],
                        projects: overviewData?.projects ?? [],
                        customization: draft,
                        customizationV2: draft,
                        publicResume: null,
                      },
                      slideIndex: previewSlideIdx,
                      showIntro: previewIntro,
                      viewportSize: virtualSize,
                      editableDoodleSlideId: editingSlideId,
                      onUpdateSlideDoodle: (sid, patch) => updateSlideMeta(sid, patch),
                    }}
                  />
                )}
              </div>
            )}
          </AdminLivePreviewFrame>
          <div className="admin-card" style={{ marginTop: '12px', marginBottom: 0, padding: '12px 14px' }}>
            <div className="admin-field" style={{ marginBottom: 0 }}>
              <label htmlFor="cust-filter-sticky">Smart Studio Search</label>
              <input
                id="cust-filter-sticky"
                className="admin-input"
                placeholder="Search any setting: radius, font, theme, gyro, balls, outline..."
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}

      <div className="admin-customizer-controls">
      <div className="admin-card">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '12px', alignItems: 'center' }}>
          <div>
            <span className="mono">LIVE VISUAL TOKEN &amp; TURNTABLE STUDIO</span>
            <h2 className="project-card-title" style={{ marginTop: '4px' }}>
              Site Customizer Studio
            </h2>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="mono-pill-btn"
              onClick={() => setPreviewOpen((prev) => !prev)}
            >
              {previewOpen ? 'Hide 1:1 Preview' : 'Show 1:1 Preview'}
            </button>
            <button
              type="button"
              className="mono-pill-btn"
              disabled={saving || undoStack.length === 0}
              onClick={handleUndo}
              title="Undo last draft edit"
            >
              <Undo2 size={13} />
              <span>Undo</span>
            </button>
            <button
              type="button"
              className="mono-pill-btn"
              disabled={saving || redoStack.length === 0}
              onClick={handleRedo}
              title="Redo draft edit"
            >
              <Redo2 size={13} />
              <span>Redo</span>
            </button>
            <button type="button" className="mono-pill-btn" disabled={saving} onClick={handleReset}>
              Reset Defaults
            </button>
            <button type="button" className="mono-pill-btn primary" disabled={saving} onClick={handleSave}>
              {saving ? 'Publishing...' : 'Save Customization'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '16px' }}>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`mono-pill-btn ${activeCategory === cat.id ? 'primary' : ''}`}
              onClick={() => setActiveCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {!previewOpen && (
          <div className="admin-field" style={{ marginTop: '14px' }}>
            <label htmlFor="cust-filter">Smart Studio Search</label>
            <input
              id="cust-filter"
              className="admin-input"
              placeholder="Try: turntable speed, magnetic snap, zoom, yellow, reorder, font, portrait..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', paddingBottom: '76px' }}>
        {filteredCatalog.map((entry) => {
          const val = getAtPath(draft, entry.path);
          return (
            <div key={entry.id} className="admin-card" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '18px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', flex: '1 1 300px' }}>
                  <CustomizerPreview entry={entry} draft={draft} />
                  <div>
                    <span className="mono" style={{ color: 'var(--gray11)', fontSize: '0.7rem' }}>
                      {entry.category.toUpperCase()}
                    </span>
                    <div style={{ fontWeight: 600, marginTop: '2px' }}>{entry.label}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--gray11)', marginTop: '2px' }}>
                      {entry.description}
                    </div>
                  </div>
                </div>

                <div style={{ flex: '1 1 320px' }}>
                  {entry.control === 'preset' && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px' }}>
                      {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((pid) => {
                        const preset = THEME_PRESETS[pid];
                        return (
                          <button
                            key={pid}
                            type="button"
                            className={`preset-swatch-btn ${draft.themePreset === pid ? 'active' : ''}`}
                            onClick={() => applyPreset(pid)}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span
                                className="cust-mini-dot"
                                style={{ width: 10, height: 10, background: preset.colors.bgColor }}
                              />
                              <span
                                className="cust-mini-dot"
                                style={{ width: 10, height: 10, background: preset.colors.accentColor }}
                              />
                              <span>{preset.label}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {entry.control === 'color' && (
                    <div className="color-wheel-row">
                      <input
                        type="color"
                        className="folio-color-wheel"
                        aria-label={entry.label}
                        value={/^#[0-9a-fA-F]{6}$/.test(String(val ?? '')) ? String(val) : draft.colors.bgColor}
                        onChange={(e) => updateDraft(setAtPath(draft, entry.path, e.target.value))}
                      />
                      <input
                        className="admin-input mono"
                        placeholder={entry.id === 'loaderBgColor' ? 'Blank = Theme BG' : ''}
                        value={String(val ?? '')}
                        onChange={(e) => updateDraft(setAtPath(draft, entry.path, e.target.value))}
                      />
                      {(entry.id === 'loaderBgColor' || entry.id === 'loaderNumberColor' || entry.id === 'loaderLogoColor' || entry.id === 'loaderCaptionColor') && String(val ?? '').trim() !== '' && (
                        <button
                          type="button"
                          className="mono-pill-btn"
                          onClick={() => updateDraft(setAtPath(draft, entry.path, ''))}
                        >
                          Reset Auto
                        </button>
                      )}
                    </div>
                  )}

                  {entry.control === 'select' && (
                    <select
                      className="admin-select"
                      value={String(val ?? '')}
                      onChange={(e) => updateDraft(setAtPath(draft, entry.path, e.target.value))}
                    >
                      {entry.options?.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}

                  {entry.control === 'range' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <input
                        type="range"
                        className="folio-slider"
                        min={entry.min}
                        max={entry.max}
                        step={entry.step}
                        value={Number(val ?? entry.min ?? 0)}
                        onChange={(e) => updateDraft(setAtPath(draft, entry.path, Number(e.target.value)))}
                      />
                      <span className="mono" style={{ minWidth: '58px', textAlign: 'right' }}>
                        {String(val)}
                        {entry.unit ?? ''}
                      </span>
                    </div>
                  )}

                  {entry.control === 'text' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <input
                        className="admin-input"
                        value={String(val ?? '')}
                        onChange={(e) => updateDraft(setAtPath(draft, entry.path, e.target.value))}
                      />
                      {entry.id === 'loaderLogoUrl' && (() => {
                        const customAnims = draft.assets.customAnimations ?? [];
                        const allAnims = [...DEFAULT_ANIMATION_PRESETS, ...customAnims];
                        return (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 8,
                              padding: 10,
                              borderRadius: 10,
                              border: '1px solid var(--gray4)',
                              background: 'var(--gray2)',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <span className="mono" style={{ fontSize: '0.66rem', fontWeight: 700 }}>
                                ANIMATION LIBRARY (USE FOR LOGO, LOADER OR SLIDES)
                              </span>
                              <label className="mono-pill-btn" style={{ cursor: 'pointer', fontSize: '0.66rem', padding: '4px 10px' }}>
                                <input
                                  type="file"
                                  accept="image/png,image/webp,image/gif"
                                  style={{ display: 'none' }}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    try {
                                      const fd = new FormData();
                                      fd.set('kind', 'animation');
                                      fd.set('file', file);
                                      const r = await apiRequest<{ url: string }>('/api/admin/v2/site-asset', {
                                        method: 'POST',
                                        body: fd,
                                      });
                                      const item = {
                                        id: `anim-${Date.now().toString(36)}`,
                                        label: file.name.replace(/\.[^.]+$/, ''),
                                        url: r.url,
                                      };
                                      updateDraft({
                                        ...draft,
                                        layout: { ...draft.layout, loaderLogoUrl: r.url },
                                        assets: {
                                          ...draft.assets,
                                          customAnimations: [...customAnims, item],
                                        },
                                      });
                                      onFeedback(`Uploaded & selected "${item.label}" animation.`);
                                    } catch (err) {
                                      onFeedback(err instanceof Error ? err.message : 'Animation upload failed', true);
                                    }
                                  }}
                                />
                                + Upload Animation
                              </label>
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: 6 }}>
                              {allAnims.map((anim) => {
                                const isActive = (draft.layout.loaderLogoUrl || '/doodles/logo-animation.png') === anim.url;
                                return (
                                  <button
                                    key={anim.id}
                                    type="button"
                                    title={anim.label}
                                    onClick={() => updateDraft(setAtPath(draft, 'layout.loaderLogoUrl', anim.url))}
                                    style={{
                                      display: 'flex',
                                      flexDirection: 'column',
                                      alignItems: 'center',
                                      gap: 4,
                                      padding: 6,
                                      borderRadius: 8,
                                      border: isActive ? '2px solid #2563eb' : '1px solid var(--gray4)',
                                      background: isActive ? '#eff6ff' : '#ffffff',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <img src={anim.url} alt={anim.label} style={{ width: 40, height: 40, objectFit: 'contain' }} />
                                    <span className="mono" style={{ fontSize: '0.58rem', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {anim.label}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {entry.control === 'textarea' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <textarea
                        rows={3}
                        className="admin-textarea"
                        value={String(val ?? '')}
                        onChange={(e) => updateDraft(setAtPath(draft, entry.path, e.target.value))}
                      />
                      {entry.id === 'heroBioLines' && (() => {
                        const bioLinesList = String(val ?? '').split(/\n+/).map((l) => l.trim()).filter(Boolean);
                        const longest = bioLinesList.reduce((m, s) => Math.max(m, s.length), 0);
                        const approxWidthPx = longest * (draft.typography.heroScaleRem * 8.2);
                        const approxHeightPx = bioLinesList.length * (draft.typography.heroScaleRem * 16 * 1.18);
                        const overlapsBubble =
                          draft.layout.showPortrait &&
                          (approxWidthPx > 460 || (approxHeightPx > 280 && approxWidthPx > 320));
                        return (
                          <div
                            className="mono"
                            style={{
                              fontSize: '0.68rem',
                              padding: '6px 10px',
                              borderRadius: 6,
                              background: overlapsBubble ? 'rgba(255, 196, 0, 0.14)' : 'rgba(0, 0, 0, 0.04)',
                              color: 'var(--gray12)',
                              border: '1px solid var(--gray5)',
                            }}
                          >
                            {overlapsBubble
                              ? 'Bubble Collision Check: Text reaches the portrait circle zone — hero text is automatically layered ABOVE the bubble.'
                              : 'Bubble Collision Check: Clear of portrait circle bounds (text remains safely layered above bubble).'}
                          </div>
                        );
                      })()}

                      {entry.id === 'heroBioLines' && (() => {
                        const drawings = draft.assets.heroNameDrawings && draft.assets.heroNameDrawings.length > 0
                          ? draft.assets.heroNameDrawings
                          : DEFAULT_HERO_NAME_DRAWINGS;
                        return (
                          <div
                            style={{
                              marginTop: 6,
                              padding: 10,
                              borderRadius: 8,
                              border: '1px dashed var(--gray8)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 8,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                              <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray11)' }}>
                                HERO NAME LINE-0 DRAWINGS ({drawings.length} IN LOOP → LANDS ON HEADLINE TEXT)
                              </span>
                              <button
                                type="button"
                                className="mono-pill-btn"
                                onClick={() =>
                                  updateDraft({
                                    ...draft,
                                    assets: { ...draft.assets, heroNameDrawings: [...DEFAULT_HERO_NAME_DRAWINGS] },
                                  })
                                }
                              >
                                Reset Default 3
                              </button>
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                              {drawings.map((dUrl, dIdx) => (
                                <div
                                  key={`${dUrl}-${dIdx}`}
                                  style={{
                                    position: 'relative',
                                    width: 112,
                                    height: 44,
                                    borderRadius: 8,
                                    border: '1px solid var(--gray5)',
                                    background: '#fff',
                                    padding: 4,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  <img src={dUrl} alt={`Drawing ${dIdx + 1}`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                                  <button
                                    type="button"
                                    aria-label="Remove hero name drawing"
                                    onClick={() => {
                                      const next = drawings.filter((_, i) => i !== dIdx);
                                      updateDraft({
                                        ...draft,
                                        assets: { ...draft.assets, heroNameDrawings: next },
                                      });
                                    }}
                                    style={{
                                      position: 'absolute',
                                      top: -5,
                                      right: -5,
                                      width: 18,
                                      height: 18,
                                      borderRadius: 9999,
                                      border: '1px solid var(--gray12)',
                                      background: '#fff',
                                      color: '#111',
                                      fontSize: '11px',
                                      lineHeight: 1,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                            <ClipboardFileZone
                              accept="image/png,image/webp,image/jpeg"
                              multiple
                              onFiles={async (files) => {
                                try {
                                  const uploaded: string[] = [];
                                  for (const file of files) {
                                    const fd = new FormData();
                                    fd.set('kind', 'heroNameDrawing');
                                    fd.set('file', file);
                                    const r = await apiRequest<{ url: string }>('/api/admin/v2/site-asset', {
                                      method: 'POST',
                                      body: fd,
                                    });
                                    uploaded.push(r.url);
                                  }
                                  updateDraft({
                                    ...draft,
                                    assets: {
                                      ...draft.assets,
                                      heroNameDrawings: [...drawings, ...uploaded],
                                    },
                                  });
                                  onFeedback(`Added ${uploaded.length} hero name drawing(s).`);
                                } catch (err) {
                                  onFeedback(err instanceof Error ? err.message : 'Upload failed', true);
                                }
                              }}
                              onError={(msg) => onFeedback(msg, true)}
                            >
                              <input
                                type="file"
                                multiple
                                accept="image/png,image/webp,image/jpeg"
                                onChange={async (e) => {
                                  const files = Array.from(e.target.files ?? []);
                                  e.target.value = '';
                                  if (!files.length) return;
                                  try {
                                    const uploaded: string[] = [];
                                    for (const file of files) {
                                      const fd = new FormData();
                                      fd.set('kind', 'heroNameDrawing');
                                      fd.set('file', file);
                                      const r = await apiRequest<{ url: string }>('/api/admin/v2/site-asset', {
                                        method: 'POST',
                                        body: fd,
                                      });
                                      uploaded.push(r.url);
                                    }
                                    updateDraft({
                                      ...draft,
                                      assets: {
                                        ...draft.assets,
                                        heroNameDrawings: [...drawings, ...uploaded],
                                      },
                                    });
                                    onFeedback(`Added ${uploaded.length} hero name drawing(s).`);
                                  } catch (err) {
                                    onFeedback(err instanceof Error ? err.message : 'Upload failed', true);
                                  }
                                }}
                              />
                            </ClipboardFileZone>
                          </div>
                        );
                      })()}

                      {entry.id === 'competitiveProgramming' && (() => {
                        const achList: AchievementItem[] =
                          draft.skills.achievements && draft.skills.achievements.length > 0
                            ? draft.skills.achievements
                            : DEFAULT_ACHIEVEMENTS;
                        const catLabels = draft.skills.categoryLabels ?? {
                          languages: 'Languages',
                          fullStack: 'Full Stack',
                          coreMl: 'Core + ML',
                        };
                        const setAchievements = (next: AchievementItem[]) => {
                          updateDraft({
                            ...draft,
                            skills: {
                              ...draft.skills,
                              achievements: next,
                              competitiveProgramming: next.map((a) => a.text).filter(Boolean).join(' | '),
                            },
                          });
                        };
                        return (
                          <div
                            style={{
                              marginTop: 8,
                              padding: 12,
                              borderRadius: 10,
                              border: '1px solid var(--gray5)',
                              background: 'var(--gray1)',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 10,
                            }}
                          >
                            <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray11)' }}>
                              SKILLS DISC CATEGORY LABELS (POSITIONS 1, 2, 3)
                            </div>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                              <input
                                className="admin-input"
                                value={catLabels.languages ?? 'Languages'}
                                placeholder="Languages"
                                onChange={(e) =>
                                  updateDraft({
                                    ...draft,
                                    skills: {
                                      ...draft.skills,
                                      categoryLabels: { ...catLabels, languages: e.target.value },
                                    },
                                  })
                                }
                              />
                              <input
                                className="admin-input"
                                value={catLabels.fullStack ?? 'Full Stack'}
                                placeholder="Full Stack"
                                onChange={(e) =>
                                  updateDraft({
                                    ...draft,
                                    skills: {
                                      ...draft.skills,
                                      categoryLabels: { ...catLabels, fullStack: e.target.value },
                                    },
                                  })
                                }
                              />
                              <input
                                className="admin-input"
                                value={catLabels.coreMl ?? 'Core + ML'}
                                placeholder="Core + ML"
                                onChange={(e) =>
                                  updateDraft({
                                    ...draft,
                                    skills: {
                                      ...draft.skills,
                                      categoryLabels: { ...catLabels, coreMl: e.target.value },
                                    },
                                  })
                                }
                              />
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                              <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray11)' }}>
                                ACHIEVEMENTS ITEMS (OPTIONAL IMAGE RIGHT &amp; OPTIONAL LINK BELOW)
                              </span>
                              <button
                                type="button"
                                className="mono-pill-btn primary"
                                onClick={() =>
                                  setAchievements([
                                    ...achList,
                                    { id: `ach-${Date.now().toString(36)}`, text: 'New Achievement', imageUrl: '', linkUrl: '', linkLabel: '' },
                                  ])
                                }
                              >
                                <Plus size={12} /> Add Achievement
                              </button>
                            </div>

                            {achList.map((ach, idx) => (
                              <div
                                key={ach.id}
                                style={{
                                  padding: 10,
                                  borderRadius: 8,
                                  border: '1px solid var(--gray5)',
                                  background: 'var(--color-surface)',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 8,
                                }}
                              >
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                                  <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 700 }}>
                                    #{idx + 1}
                                  </span>
                                  <div style={{ display: 'flex', gap: 4 }}>
                                    <button
                                      type="button"
                                      className="mono-pill-btn"
                                      disabled={idx === 0}
                                      onClick={() => {
                                        const cp = [...achList];
                                        [cp[idx - 1], cp[idx]] = [cp[idx]!, cp[idx - 1]!];
                                        setAchievements(cp);
                                      }}
                                    >
                                      ↑
                                    </button>
                                    <button
                                      type="button"
                                      className="mono-pill-btn"
                                      disabled={idx === achList.length - 1}
                                      onClick={() => {
                                        const cp = [...achList];
                                        [cp[idx + 1], cp[idx]] = [cp[idx]!, cp[idx + 1]!];
                                        setAchievements(cp);
                                      }}
                                    >
                                      ↓
                                    </button>
                                    <button
                                      type="button"
                                      className="mono-pill-btn"
                                      onClick={() => setAchievements(achList.filter((_, i) => i !== idx))}
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                                <textarea
                                  rows={2}
                                  className="admin-textarea"
                                  value={ach.text}
                                  onChange={(e) =>
                                    setAchievements(
                                      achList.map((a, i) => (i === idx ? { ...a, text: e.target.value } : a))
                                    )
                                  }
                                />
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                                  <input
                                    className="admin-input"
                                    placeholder="Optional link URL (https://...)"
                                    value={ach.linkUrl ?? ''}
                                    onChange={(e) =>
                                      setAchievements(
                                        achList.map((a, i) => (i === idx ? { ...a, linkUrl: e.target.value } : a))
                                      )
                                    }
                                  />
                                  <input
                                    className="admin-input"
                                    placeholder="Optional link label"
                                    value={ach.linkLabel ?? ''}
                                    onChange={(e) =>
                                      setAchievements(
                                        achList.map((a, i) => (i === idx ? { ...a, linkLabel: e.target.value } : a))
                                      )
                                    }
                                  />
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                  <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={async (e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      if (!f) return;
                                      try {
                                        const fd = new FormData();
                                        fd.set('kind', 'achievementMedia');
                                        fd.set('file', f);
                                        const r = await apiRequest<{ url: string }>('/api/admin/v2/site-asset', {
                                          method: 'POST',
                                          body: fd,
                                        });
                                        setAchievements(
                                          achList.map((a, i) => (i === idx ? { ...a, imageUrl: r.url } : a))
                                        );
                                        onFeedback('Uploaded achievement image.');
                                      } catch (err) {
                                        onFeedback(err instanceof Error ? err.message : 'Upload failed', true);
                                      }
                                    }}
                                  />
                                  {ach.imageUrl?.trim() && (
                                    <>
                                      <img src={ach.imageUrl} alt="" style={{ height: 34, width: 'auto', borderRadius: 4, border: '1px solid var(--gray5)' }} />
                                      <button
                                        type="button"
                                        className="mono-pill-btn"
                                        onClick={() =>
                                          setAchievements(
                                            achList.map((a, i) => (i === idx ? { ...a, imageUrl: '' } : a))
                                          )
                                        }
                                      >
                                        Clear Image
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {entry.control === 'toggle' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) => updateDraft(setAtPath(draft, entry.path, e.target.checked))}
                        />
                        <span className="mono">{Boolean(val) ? 'ENABLED' : 'DISABLED'}</span>
                      </label>

                      {entry.id === 'useHanddrawnBalls' && (() => {
                        const themeColors = [
                          draft.colors.ballPrimaryColor,
                          draft.colors.ballSecondaryColor,
                          draft.colors.ballAccentColor,
                          draft.colors.accentColor,
                        ];
                        const activeColors =
                          draft.layout.ballCustomColors && draft.layout.ballCustomColors.length > 0
                            ? draft.layout.ballCustomColors
                            : [];
                        const ballSprites =
                          draft.assets.customBallSprites && draft.assets.customBallSprites.length > 0
                            ? draft.assets.customBallSprites
                            : DEFAULT_HANDDRAWN_BALL_SPRITES;
                        return (
                          <div
                            style={{
                              padding: 10,
                              border: '1px dashed var(--gray8)',
                              borderRadius: 8,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 10,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                              <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray11)' }}>
                                BALL COLORS ({activeColors.length > 0 ? 'CUSTOM OVERRIDES' : 'FOLLOWING WEBSITE THEME'})
                              </span>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="mono-pill-btn"
                                  onClick={() =>
                                    updateDraft({
                                      ...draft,
                                      layout: { ...draft.layout, ballCustomColors: [...themeColors] },
                                    })
                                  }
                                >
                                  Customize Colors
                                </button>
                                {activeColors.length > 0 && (
                                  <button
                                    type="button"
                                    className="mono-pill-btn"
                                    onClick={() =>
                                      updateDraft({
                                        ...draft,
                                        layout: { ...draft.layout, ballCustomColors: [] },
                                      })
                                    }
                                  >
                                    Use Theme Colors
                                  </button>
                                )}
                              </div>
                            </div>
                            {activeColors.length > 0 && (
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                                {activeColors.map((hex, cIdx) => (
                                  <div key={cIdx} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                    <input
                                      type="color"
                                      className="folio-color-wheel"
                                      value={hex}
                                      onChange={(e) => {
                                        const next = activeColors.map((c, i) => (i === cIdx ? e.target.value : c));
                                        updateDraft({ ...draft, layout: { ...draft.layout, ballCustomColors: next } });
                                      }}
                                    />
                                    <button
                                      type="button"
                                      aria-label="Remove color"
                                      onClick={() => {
                                        const next = activeColors.filter((_, i) => i !== cIdx);
                                        updateDraft({ ...draft, layout: { ...draft.layout, ballCustomColors: next } });
                                      }}
                                      style={{ border: 'none', background: 'none', cursor: 'pointer', fontWeight: 700 }}
                                    >
                                      ×
                                    </button>
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  className="mono-pill-btn"
                                  onClick={() =>
                                    updateDraft({
                                      ...draft,
                                      layout: { ...draft.layout, ballCustomColors: [...activeColors, draft.colors.accentColor] },
                                    })
                                  }
                                >
                                  + Color
                                </button>
                              </div>
                            )}

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                              <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray11)' }}>
                                10 HAND-DRAWN GRAYSCALE BALL SPRITES ({ballSprites.length} ACTIVE)
                              </span>
                              <button
                                type="button"
                                className="mono-pill-btn"
                                onClick={() =>
                                  updateDraft({
                                    ...draft,
                                    assets: { ...draft.assets, customBallSprites: [...DEFAULT_HANDDRAWN_BALL_SPRITES] },
                                  })
                                }
                              >
                                Reset Default 10
                              </button>
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                              {ballSprites.map((spUrl, sIdx) => (
                                <div
                                  key={`${spUrl}-${sIdx}`}
                                  style={{
                                    position: 'relative',
                                    width: 44,
                                    height: 44,
                                    borderRadius: 9999,
                                    border: '1px solid var(--gray5)',
                                    background: '#f6f6f6',
                                    padding: 4,
                                    display: 'grid',
                                    placeItems: 'center',
                                  }}
                                >
                                  <img src={spUrl} alt={`Ball ${sIdx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                                  <button
                                    type="button"
                                    aria-label="Remove ball sprite"
                                    onClick={() =>
                                      updateDraft({
                                        ...draft,
                                        assets: {
                                          ...draft.assets,
                                          customBallSprites: ballSprites.filter((_, i) => i !== sIdx),
                                        },
                                      })
                                    }
                                    style={{
                                      position: 'absolute',
                                      top: -5,
                                      right: -5,
                                      width: 18,
                                      height: 18,
                                      borderRadius: 9999,
                                      border: '1px solid var(--gray12)',
                                      background: '#fff',
                                      color: '#111',
                                      fontSize: '11px',
                                      lineHeight: 1,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                      {entry.id === 'enableBallLogos' && (
                        <div
                          style={{
                            padding: 10,
                            border: '1px dashed var(--gray8)',
                            borderRadius: 8,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                          }}
                        >
                          <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray11)' }}>
                            UPLOAD SKILL LOGOS (C, C++, JAVA, PYTHON, ETC.)
                          </div>
                          <ClipboardFileZone
                            accept="image/png,image/webp,image/jpeg"
                            multiple
                            onFiles={(files) => void handleSkillLogosUpload(files)}
                            onError={(msg) => onFeedback(msg, true)}
                          >
                            <input
                              type="file"
                              multiple
                              accept="image/png,image/webp,image/jpeg"
                              onChange={(e) => {
                                if (e.target.files && e.target.files.length > 0) {
                                  void handleSkillLogosUpload(e.target.files);
                                  e.target.value = '';
                                }
                              }}
                            />
                          </ClipboardFileZone>
                          {(draft.assets.skillLogos ?? []).length > 0 && (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                              {(draft.assets.skillLogos ?? []).map((logoUrl, idx) => (
                                <div
                                  key={`inline-${logoUrl}-${idx}`}
                                  style={{
                                    position: 'relative',
                                    width: 44,
                                    height: 44,
                                    borderRadius: 9999,
                                    border: '1px solid var(--gray5)',
                                    background: draft.colors.bgColor,
                                    display: 'grid',
                                    placeItems: 'center',
                                    padding: 6,
                                  }}
                                >
                                  <img
                                    src={logoUrl}
                                    alt={`Skill ${idx + 1}`}
                                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                  />
                                  <button
                                    type="button"
                                    aria-label="Remove skill logo"
                                    onClick={() => {
                                      const next = (draft.assets.skillLogos ?? []).filter((_, i) => i !== idx);
                                      const nextBaked = { ...(draft.assets.bakedSkillLogos ?? {}) };
                                      delete nextBaked[logoUrl];
                                      updateDraft({
                                        ...draft,
                                        assets: {
                                          ...draft.assets,
                                          skillLogos: next,
                                          bakedSkillLogos: nextBaked,
                                        },
                                      });
                                    }}
                                    style={{
                                      position: 'absolute',
                                      top: -5,
                                      right: -5,
                                      width: 18,
                                      height: 18,
                                      borderRadius: 9999,
                                      border: '1px solid var(--gray12)',
                                      background: '#fff',
                                      color: '#111',
                                      fontSize: '11px',
                                      lineHeight: 1,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                          {(draft.assets.skillLogos ?? []).length > 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                className="mono-pill-btn"
                                disabled={saving}
                                onClick={() =>
                                  updateDraft({
                                    ...draft,
                                    assets: {
                                      ...draft.assets,
                                      skillLogos: [...DEFAULT_HANDDRAWN_BALL_LOGOS],
                                    },
                                  })
                                }
                              >
                                Use 7 Hand-Drawn Logos
                              </button>
                              <button
                                type="button"
                                className="mono-pill-btn"
                                disabled={saving}
                                onClick={() => void handleBakeExistingLogos()}
                              >
                                Re-Bake Spherical Textures
                              </button>
                              <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray11)' }}>
                                {Object.keys(draft.assets.bakedSkillLogos ?? {}).length}/
                                {(draft.assets.skillLogos ?? []).length} pre-rendered
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {entry.control === 'randomizer' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="mono-pill-btn primary"
                        onClick={() => {
                          const nextSeed = Math.floor(1000 + Math.random() * 900000);
                          updateDraft(setAtPath(draft, entry.path, nextSeed));
                        }}
                      >
                        <Shuffle size={13} />
                        <span>Randomize Spheres</span>
                      </button>
                      <span className="mono" style={{ color: 'var(--gray11)' }}>
                        SEED #{String(val ?? 2026)}
                      </span>
                    </div>
                  )}

                  {entry.control === 'slideOrder' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {(draft.layout.slideOrder || DEFAULT_SLIDE_ORDER).map((sid, idx, arr) => {
                        const customMatch = (draft.layout.customSlides ?? []).find((c) => c.id === sid);
                        const meta = getSlideMeta(sid);
                        const titleText = customMatch
                          ? `${String(idx + 1).padStart(2, '0')}. ${meta.label || customMatch.label} (Custom)`
                          : `${String(idx + 1).padStart(2, '0')}. ${meta.label || SLIDE_LABELS[sid]?.replace(/^\d+\.\s*/, '') || sid}`;
                        const isEditing = editingSlideId === sid;
                        return (
                          <div
                            key={sid}
                            style={{
                              border: '1px solid var(--gray5)',
                              borderRadius: 10,
                              background: 'var(--gray1)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              draggable
                              onDragStart={() => setDragSlideIdx(idx)}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={() => {
                                if (dragSlideIdx !== null) {
                                  moveSlide(dragSlideIdx, idx);
                                  setDragSlideIdx(null);
                                }
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '6px 10px',
                                cursor: 'grab',
                              }}
                            >
                              <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem' }}>
                                <GripVertical size={14} />
                                {BUILTIN_SLIDE_BITMAP_ICONS[sid as BuiltinSlideId] ? (
                                  <PixelBitmapIcon
                                    src={BUILTIN_SLIDE_BITMAP_ICONS[sid as BuiltinSlideId]!}
                                    size={16}
                                    color={meta.accentColor || draft.colors.inkColor}
                                  />
                                ) : (
                                  <SlideIconGlyph icon={meta.icon} size={14} color={meta.accentColor || undefined} />
                                )}
                                <span className="mono">{titleText}</span>
                              </span>
                              <span style={{ display: 'flex', gap: '4px' }}>
                                <button
                                  type="button"
                                  className={`square-icon-btn ${isEditing ? 'primary' : ''}`}
                                  style={{ width: 26, height: 26 }}
                                  onClick={() => {
                                    const nextId = isEditing ? null : sid;
                                    setEditingSlideId(nextId);
                                    if (nextId) {
                                      setPreviewIntro(false);
                                      setPreviewSlideIdx(idx);
                                    }
                                  }}
                                  aria-label="Edit slide appearance"
                                  title="Edit slide title, description, PNG doodle, icon, color & elements"
                                >
                                  <Pencil size={12} />
                                </button>
                                <button
                                  type="button"
                                  className="square-icon-btn"
                                  style={{ width: 26, height: 26 }}
                                  disabled={idx === 0}
                                  onClick={() => moveSlide(idx, idx - 1)}
                                  aria-label="Move slide up"
                                >
                                  <ArrowUp size={12} />
                                </button>
                                <button
                                  type="button"
                                  className="square-icon-btn"
                                  style={{ width: 26, height: 26 }}
                                  disabled={idx === arr.length - 1}
                                  onClick={() => moveSlide(idx, idx + 1)}
                                  aria-label="Move slide down"
                                >
                                  <ArrowDown size={12} />
                                </button>
                                <button
                                  type="button"
                                  className="square-icon-btn"
                                  style={{ width: 26, height: 26 }}
                                  disabled={arr.length <= 2}
                                  onClick={() => deleteSlide(idx)}
                                  aria-label="Delete slide"
                                  title="Delete slide"
                                >
                                  <Trash2 size={12} />
                                </button>
                              </span>
                            </div>

                            {isEditing && (
                              <div
                                style={{
                                  padding: '12px',
                                  borderTop: '1px solid var(--gray5)',
                                  background: '#ffffff',
                                  display: 'grid',
                                  gridTemplateColumns: '190px 1fr',
                                  gap: '12px',
                                }}
                              >
                                {/* Live 1:1 Slide Card Mini-Replica with draggable PNG doodle */}
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                  <div
                                    style={{
                                      position: 'relative',
                                      height: 120,
                                      borderRadius: 6,
                                      border: '1px solid var(--gray5)',
                                      background: meta.bgColor || draft.colors.surfaceColor,
                                      color: draft.colors.inkColor,
                                      padding: '10px',
                                      overflow: 'hidden',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      justifyContent: 'space-between',
                                    }}
                                  >
                                    {!meta.hideDecoration && !(sid === 'experience' && meta.element === 'circle') && (
                                      <SlidePresetDecoration
                                        element={meta.element}
                                        accentColor={meta.accentColor || draft.colors.accentColor}
                                        compact
                                      />
                                    )}
                                    {!meta.hidePrimaryElement && sid === 'experience' && meta.element === 'circle' && (
                                      <div
                                        aria-hidden="true"
                                        style={{
                                          position: 'absolute',
                                          right: 12,
                                          top: '50%',
                                          transform: 'translateY(-50%)',
                                          width: 48,
                                          height: 48,
                                          borderRadius: 9999,
                                          background: meta.accentColor || draft.colors.ballPrimaryColor,
                                          display: 'grid',
                                          placeItems: 'center',
                                          pointerEvents: 'none',
                                        }}
                                      >
                                        {!meta.hideIcon && !(meta.doodleUrl && meta.doodleAsIcon) && (
                                          <PixelBitmapIcon
                                            src={BUILTIN_SLIDE_BITMAP_ICONS.experience!}
                                            size={24}
                                            color={draft.colors.inkColor}
                                          />
                                        )}
                                      </div>
                                    )}
                                    {!meta.hidePrimaryElement && sid === 'bio' && draft.layout.showPortrait && (
                                      <div
                                        aria-hidden="true"
                                        style={{
                                          position: 'absolute',
                                          right: 10,
                                          bottom: 8,
                                          width: 44,
                                          height: 44,
                                          borderRadius: 9999,
                                          background: meta.accentColor || draft.colors.accentColor,
                                          overflow: 'hidden',
                                          display: 'flex',
                                          alignItems: 'flex-end',
                                          justifyContent: 'center',
                                        }}
                                      >
                                        {draft.assets.portraitUrl && (
                                          <img
                                            src={draft.assets.portraitUrl}
                                            alt=""
                                            style={{ width: '90%', height: '90%', objectFit: 'contain' }}
                                          />
                                        )}
                                      </div>
                                    )}
                                    <SlideDoodleLayer
                                      slideId={sid}
                                      meta={meta}
                                      baseSizePx={34}
                                      editable={Boolean(meta.doodleUrl)}
                                      onMove={(targetSid, nx, ny) =>
                                        updateSlideMeta(targetSid, { doodleX: nx, doodleY: ny })
                                      }
                                      onTransform={(targetSid, patch) => updateSlideMeta(targetSid, patch)}
                                    />
                                    <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                                      {!meta.hideIcon && !(meta.doodleUrl && meta.doodleAsIcon) && (
                                        BUILTIN_SLIDE_BITMAP_ICONS[sid as BuiltinSlideId] ? (
                                          sid !== 'experience' || meta.element !== 'circle' ? (
                                            <PixelBitmapIcon
                                              src={BUILTIN_SLIDE_BITMAP_ICONS[sid as BuiltinSlideId]!}
                                              size={sid === 'academics' ? 28 : 20}
                                              color={meta.accentColor || draft.colors.inkColor}
                                            />
                                          ) : null
                                        ) : (
                                          <SlideIconGlyph
                                            icon={meta.icon}
                                            size={14}
                                            color={meta.accentColor || draft.colors.inkColor}
                                          />
                                        )
                                      )}
                                      {!meta.hideLabel && (
                                        <span className="mono" style={{ fontSize: '0.58rem', opacity: 0.72, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                          {meta.label || sid.toUpperCase()}
                                        </span>
                                      )}
                                    </div>
                                    <div style={{ position: 'relative', zIndex: 2, maxWidth: sid === 'experience' || sid === 'bio' ? '64%' : '100%' }}>
                                      {!meta.hideTitle && (
                                        <div
                                          style={{
                                            fontWeight: 600,
                                            fontSize: '0.92rem',
                                            color: meta.accentColor || draft.colors.inkColor,
                                            lineHeight: 1.12,
                                          }}
                                        >
                                          {meta.title || sid}
                                        </div>
                                      )}
                                      {!meta.hideDescription && meta.description && (
                                        <div style={{ fontSize: '0.62rem', opacity: 0.78, marginTop: 2, lineHeight: 1.2 }}>
                                          {meta.description.slice(0, 52)}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                  {meta.doodleUrl && (
                                    <span className="mono" style={{ fontSize: '0.6rem', color: 'var(--gray11)' }}>
                                      Drag doodle in preview ({Math.round(meta.doodleX ?? 50)}%, {Math.round(meta.doodleY ?? 50)}%)
                                    </span>
                                  )}
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                                  <input
                                    className="admin-input"
                                    placeholder="Slide Title / Display Copy"
                                    value={meta.title ?? ''}
                                    onChange={(e) => updateSlideMeta(sid, { title: e.target.value })}
                                  />
                                  <input
                                    className="admin-input"
                                    placeholder="Floating Label"
                                    value={meta.label ?? ''}
                                    onChange={(e) => updateSlideMeta(sid, { label: e.target.value })}
                                  />
                                  <textarea
                                    className="admin-input"
                                    rows={2}
                                    style={{ gridColumn: '1 / -1', resize: 'vertical' }}
                                    placeholder={sid === 'bio' ? 'Bio lines (one per line)...' : 'Slide Description / Body Copy...'}
                                    value={meta.description ?? ''}
                                    onChange={(e) => updateSlideMeta(sid, { description: e.target.value })}
                                  />
                                  <input
                                    className="admin-input"
                                    placeholder="Extra Badge / Button Label"
                                    value={meta.extraCtaText ?? ''}
                                    onChange={(e) => updateSlideMeta(sid, { extraCtaText: e.target.value })}
                                  />
                                  <input
                                    className="admin-input"
                                    placeholder="Extra Button Link (https://...)"
                                    value={meta.extraCtaUrl ?? ''}
                                    onChange={(e) => updateSlideMeta(sid, { extraCtaUrl: e.target.value })}
                                  />
                                  <select
                                    className="admin-select"
                                    value={meta.icon ?? 'none'}
                                    onChange={(e) => updateSlideMeta(sid, { icon: e.target.value as SlideIconId })}
                                  >
                                    {ICON_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    className="admin-select"
                                    value={meta.element ?? 'none'}
                                    onChange={(e) =>
                                      updateSlideMeta(sid, { element: e.target.value as SlideVisualElement })
                                    }
                                  >
                                    {ELEMENT_OPTIONS.map((opt) => (
                                      <option key={opt.value} value={opt.value}>
                                        Element: {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                  <div className="color-wheel-row">
                                    <input
                                      type="color"
                                      className="folio-color-wheel"
                                      title="Slide Surface Background"
                                      value={meta.bgColor || draft.colors.surfaceColor}
                                      onChange={(e) => updateSlideMeta(sid, { bgColor: e.target.value })}
                                    />
                                    <span className="mono" style={{ fontSize: '0.68rem' }}>Sheet BG</span>
                                  </div>
                                  <div className="color-wheel-row">
                                    <input
                                      type="color"
                                      className="folio-color-wheel"
                                      title="Slide Accent / Element Color"
                                      value={meta.accentColor || draft.colors.accentColor}
                                      onChange={(e) => updateSlideMeta(sid, { accentColor: e.target.value })}
                                    />
                                    <span className="mono" style={{ fontSize: '0.68rem' }}>Accent</span>
                                  </div>

                                  {/* Custom Tablet PNG Doodle / Icon Controls */}
                                  <div
                                    style={{
                                      gridColumn: '1 / -1',
                                      padding: 10,
                                      borderRadius: 8,
                                      border: '1px dashed var(--gray7)',
                                      background: 'var(--gray1)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: 8,
                                    }}
                                  >
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                      <span className="mono" style={{ fontSize: '0.66rem', fontWeight: 700 }}>
                                        CUSTOM PNG DOODLE / SLIDE ICON
                                      </span>
                                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                        <label
                                          className="mono-pill-btn"
                                          style={{ cursor: 'pointer', fontSize: '0.68rem', padding: '4px 10px' }}
                                        >
                                          <input
                                            type="file"
                                            accept="image/png,image/webp,image/*"
                                            style={{ display: 'none' }}
                                            onChange={(e) => {
                                              const f = e.target.files?.[0];
                                              if (f) void handleSlideDoodleUpload(sid, f);
                                              e.currentTarget.value = '';
                                            }}
                                          />
                                          {meta.doodleUrl ? 'Replace PNG' : '+ Upload PNG'}
                                        </label>
                                        {meta.doodleUrl && (
                                          <button
                                            type="button"
                                            className="mono-pill-btn"
                                            style={{ fontSize: '0.68rem', padding: '4px 10px' }}
                                            onClick={() =>
                                              updateSlideMeta(sid, { doodleUrl: '', useHanddrawnArt: false })
                                            }
                                          >
                                            Clear PNG
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {/* Built-in Extracted Hand-Drawn Doodles Library Picker */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                      <span className="mono" style={{ fontSize: '0.6rem', color: 'var(--gray11)' }}>
                                        HAND-DRAWN DOODLE GALLERY (CLICK TO APPLY TO THIS SLIDE):
                                      </span>
                                      <div
                                        style={{
                                          display: 'grid',
                                          gridTemplateColumns: 'repeat(auto-fill, minmax(46px, 1fr))',
                                          gap: 5,
                                          maxHeight: 112,
                                          overflowY: 'auto',
                                          padding: 4,
                                          borderRadius: 6,
                                          border: '1px solid var(--gray4)',
                                          background: '#ffffff',
                                        }}
                                      >
                                        {[
                                          ...DOODLE_ASSET_CATALOG,
                                          ...DEFAULT_ANIMATION_PRESETS,
                                          ...(draft.assets.customAnimations ?? []),
                                        ].map((item) => {
                                          const active = meta.doodleUrl === item.url;
                                          return (
                                            <button
                                              key={item.id}
                                              type="button"
                                              title={item.label}
                                              onClick={() =>
                                                updateSlideMeta(sid, {
                                                  doodleUrl: item.url,
                                                  useHanddrawnArt: true,
                                                  doodleX: meta.doodleX ?? 50,
                                                  doodleY: meta.doodleY ?? 50,
                                                  doodleScale: meta.doodleScale ?? 1.8,
                                                })
                                              }
                                              style={{
                                                height: 40,
                                                padding: 3,
                                                borderRadius: 6,
                                                border: active ? '2px solid #2563eb' : '1px solid var(--gray4)',
                                                background: active ? '#eff6ff' : '#f8fafc',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                              }}
                                            >
                                              <img
                                                src={item.url}
                                                alt={item.label}
                                                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                                              />
                                            </button>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {meta.doodleUrl && (
                                      <>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.74rem' }}>
                                            <input
                                              type="checkbox"
                                              checked={Boolean(meta.doodleAsIcon)}
                                              onChange={(e) => updateSlideMeta(sid, { doodleAsIcon: e.target.checked })}
                                            />
                                            <span>Use PNG as slide icon</span>
                                          </label>
                                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.74rem' }}>
                                            <input
                                              type="checkbox"
                                              checked={Boolean(meta.doodleUseTint)}
                                              onChange={(e) => updateSlideMeta(sid, { doodleUseTint: e.target.checked })}
                                            />
                                            <span>Solid Tint Color</span>
                                          </label>
                                          <div className="color-wheel-row">
                                            <input
                                              type="color"
                                              className="folio-color-wheel"
                                              title="Doodle PNG Color"
                                              value={meta.doodleColor || draft.colors.inkColor}
                                              onChange={(e) =>
                                                updateSlideMeta(sid, { doodleColor: e.target.value, doodleUseTint: true })
                                              }
                                            />
                                            <span className="mono" style={{ fontSize: '0.64rem' }}>PNG Tint</span>
                                          </div>
                                        </div>

                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                                          <label className="mono" style={{ fontSize: '0.64rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <span>X Pos: {Math.round(meta.doodleX ?? 50)}%</span>
                                            <input
                                              type="range"
                                              min={-20}
                                              max={120}
                                              step={1}
                                              value={meta.doodleX ?? 50}
                                              onChange={(e) => updateSlideMeta(sid, { doodleX: Number(e.target.value) })}
                                            />
                                          </label>
                                          <label className="mono" style={{ fontSize: '0.64rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <span>Y Pos: {Math.round(meta.doodleY ?? 50)}%</span>
                                            <input
                                              type="range"
                                              min={-20}
                                              max={120}
                                              step={1}
                                              value={meta.doodleY ?? 50}
                                              onChange={(e) => updateSlideMeta(sid, { doodleY: Number(e.target.value) })}
                                            />
                                          </label>
                                          <label className="mono" style={{ fontSize: '0.64rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <span>Scale: {(meta.doodleScale ?? 1).toFixed(2)}x</span>
                                            <input
                                              type="range"
                                              min={0.2}
                                              max={3.5}
                                              step={0.05}
                                              value={meta.doodleScale ?? 1}
                                              onChange={(e) => updateSlideMeta(sid, { doodleScale: Number(e.target.value) })}
                                            />
                                          </label>
                                          <label className="mono" style={{ fontSize: '0.64rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <span>Rotate: {Math.round(meta.doodleRotation ?? 0)}°</span>
                                            <input
                                              type="range"
                                              min={-180}
                                              max={180}
                                              step={2}
                                              value={meta.doodleRotation ?? 0}
                                              onChange={(e) => updateSlideMeta(sid, { doodleRotation: Number(e.target.value) })}
                                            />
                                          </label>
                                          <label className="mono" style={{ fontSize: '0.64rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <span>Hue Shift: {Math.round(meta.doodleHueDeg ?? 0)}°</span>
                                            <input
                                              type="range"
                                              min={-180}
                                              max={180}
                                              step={5}
                                              value={meta.doodleHueDeg ?? 0}
                                              onChange={(e) => updateSlideMeta(sid, { doodleHueDeg: Number(e.target.value) })}
                                            />
                                          </label>
                                          <label className="mono" style={{ fontSize: '0.64rem', display: 'flex', flexDirection: 'column', gap: 2 }}>
                                            <span>Opacity: {Math.round((meta.doodleOpacity ?? 1) * 100)}%</span>
                                            <input
                                              type="range"
                                              min={0.1}
                                              max={1}
                                              step={0.05}
                                              value={meta.doodleOpacity ?? 1}
                                              onChange={(e) => updateSlideMeta(sid, { doodleOpacity: Number(e.target.value) })}
                                            />
                                          </label>
                                        </div>
                                      </>
                                    )}
                                  </div>

                                  {/* Per-Element Visibility Toggles */}
                                  <div
                                    style={{
                                      gridColumn: '1 / -1',
                                      padding: 10,
                                      borderRadius: 8,
                                      border: '1px solid var(--gray4)',
                                      background: 'var(--gray1)',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: 6,
                                    }}
                                  >
                                    <span className="mono" style={{ fontSize: '0.64rem', fontWeight: 700 }}>
                                      SLIDE ELEMENTS VISIBILITY (TOGGLE ANY ELEMENT ON / OFF)
                                    </span>
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                                      {(
                                        [
                                          { key: 'hideLabel', label: 'Floating Label' },
                                          { key: 'hideTitle', label: sid === 'bio' ? 'Bio Headline' : 'Slide Title' },
                                          { key: 'hideDescription', label: sid === 'manifesto' ? 'Manifesto Copy' : 'Description' },
                                          { key: 'hideIcon', label: 'Slide Icon / PNG' },
                                          { key: 'hideDecoration', label: 'Preset Deco' },
                                          {
                                            key: 'hidePrimaryElement',
                                            label:
                                              sid === 'bio'
                                                ? 'Portrait Circle'
                                                : sid === 'experience'
                                                  ? 'Accent Circle'
                                                  : sid === 'contact'
                                                    ? 'Center Email'
                                                    : sid === 'manifesto'
                                                      ? 'Floating Pills'
                                                      : 'Primary Graphic',
                                          },
                                          {
                                            key: 'hideSecondaryElement',
                                            label:
                                              sid === 'bio'
                                                ? 'Wanna Play Link'
                                                : sid === 'contact'
                                                  ? 'Corner Socials'
                                                  : 'Secondary Element',
                                          },
                                        ] as const
                                      ).map((el) => {
                                        const hidden = Boolean(meta[el.key]);
                                        return (
                                          <button
                                            key={el.key}
                                            type="button"
                                            className={`mono-pill-btn ${hidden ? '' : 'primary'}`}
                                            style={{ fontSize: '0.66rem', padding: '4px 9px', opacity: hidden ? 0.65 : 1 }}
                                            onClick={() => updateSlideMeta(sid, { [el.key]: !hidden })}
                                          >
                                            {hidden ? 'Hidden: ' : 'Shown: '}
                                            {el.label}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Soft-Deleted Slide Archive Vault + Built-in Restore */}
                      {((draft.layout.archivedSlides?.length ?? 0) > 0 ||
                        DEFAULT_SLIDE_ORDER.some((sid) => !(draft.layout.slideOrder || []).includes(sid))) && (
                        <div
                          style={{
                            marginTop: 8,
                            padding: 10,
                            borderRadius: 8,
                            border: '1px solid var(--gray5)',
                            background: 'var(--gray1)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span className="mono" style={{ fontSize: '0.68rem', fontWeight: 700 }}>
                              ARCHIVED SLIDES VAULT (NON-DESTRUCTIVE SOFT-DELETE BACKUP)
                            </span>
                            <span className="mono" style={{ fontSize: '0.64rem', color: 'var(--gray11)' }}>
                              Never permanently erased
                            </span>
                          </div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {(draft.layout.archivedSlides ?? [])
                              .filter((rec) => !(draft.layout.slideOrder || []).includes(rec.id))
                              .map((rec) => (
                                <button
                                  key={`arch-${rec.id}`}
                                  type="button"
                                  className="mono-pill-btn"
                                  title={`Deleted ${new Date(rec.deletedAt).toLocaleString()} — click to restore`}
                                  onClick={() => restoreArchivedSlide(rec)}
                                >
                                  <RotateCcw size={11} />
                                  <span>
                                    Restore {rec.meta?.label || rec.customSlide?.label || rec.id}
                                    {rec.customSlide ? ' (Custom)' : ''}
                                    {rec.meta?.doodleUrl ? ' · PNG' : ''}
                                  </span>
                                </button>
                              ))}
                            {DEFAULT_SLIDE_ORDER.filter(
                              (sid) =>
                                !(draft.layout.slideOrder || []).includes(sid) &&
                                !(draft.layout.archivedSlides ?? []).some((a) => a.id === sid)
                            ).map((sid) => (
                              <button
                                key={sid}
                                type="button"
                                className="mono-pill-btn"
                                onClick={() => restoreBuiltinSlide(sid)}
                              >
                                <RotateCcw size={11} />
                                <span>Restore {sid}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Add Custom Slide with Icon, Element, Colors & Live Preview */}
                      <div
                        style={{
                          marginTop: 8,
                          padding: 12,
                          border: '1px dashed var(--gray8)',
                          borderRadius: 8,
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: 8,
                        }}
                      >
                        <input
                          className="admin-input"
                          placeholder="New slide label (e.g. Research)"
                          value={newSlide.label}
                          onChange={(e) => setNewSlide({ ...newSlide, label: e.target.value })}
                        />
                        <input
                          className="admin-input"
                          placeholder="Display title (e.g. Publications)"
                          value={newSlide.title}
                          onChange={(e) => setNewSlide({ ...newSlide, title: e.target.value })}
                        />
                        <input
                          className="admin-input"
                          style={{ gridColumn: '1 / -1' }}
                          placeholder="Slide description..."
                          value={newSlide.body}
                          onChange={(e) => setNewSlide({ ...newSlide, body: e.target.value })}
                        />
                        <select
                          className="admin-select"
                          value={newSlide.icon}
                          onChange={(e) => setNewSlide({ ...newSlide, icon: e.target.value as SlideIconId })}
                        >
                          {ICON_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Icon: {opt.label}
                            </option>
                          ))}
                        </select>
                        <select
                          className="admin-select"
                          value={newSlide.element}
                          onChange={(e) =>
                            setNewSlide({ ...newSlide, element: e.target.value as SlideVisualElement })
                          }
                        >
                          {ELEMENT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              Element: {opt.label}
                            </option>
                          ))}
                        </select>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <input
                            type="color"
                            className="folio-color-wheel"
                            title="Accent color"
                            value={newSlide.accentColor}
                            onChange={(e) => setNewSlide({ ...newSlide, accentColor: e.target.value })}
                          />
                          <input
                            type="color"
                            className="folio-color-wheel"
                            title="Sheet background"
                            value={newSlide.bgColor || draft.colors.surfaceColor}
                            onChange={(e) => setNewSlide({ ...newSlide, bgColor: e.target.value })}
                          />
                        </div>
                        <button
                          type="button"
                          className="mono-pill-btn primary"
                          onClick={handleAddCustomSlide}
                        >
                          <Plus size={13} />
                          <span>Add Slide</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {entry.control === 'asset' && entry.assetKind && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <ClipboardFileZone
                        accept={entry.accept}
                        onFiles={(files) => {
                          if (files[0] && entry.assetKind) {
                            void handleAssetUpload(entry.assetKind, files[0]);
                          }
                        }}
                        onError={(msg) => onFeedback(msg, true)}
                      >
                        <input
                          type="file"
                          accept={entry.accept}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file && entry.assetKind) {
                              void handleAssetUpload(entry.assetKind, file);
                            }
                          }}
                        />
                      </ClipboardFileZone>

                      {entry.assetKind === 'portrait' && Boolean(val) && (
                        <div
                          style={{
                            display: 'flex',
                            gap: 14,
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            padding: 10,
                            border: '1px solid var(--gray5)',
                            borderRadius: 10,
                            background: 'var(--gray1)',
                          }}
                        >
                          {/* Interactive Draggable Portrait Sticker Circle Preview */}
                          <div
                            title="Drag inside circle to position your portrait sticker"
                            onPointerDown={(e) => {
                              portraitDragRef.current = {
                                active: true,
                                startX: e.clientX,
                                startY: e.clientY,
                                origX: draft.assets.portraitOffsetX ?? 0,
                                origY: draft.assets.portraitOffsetY ?? 0,
                              };
                              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                            }}
                            onPointerMove={(e) => {
                              if (!portraitDragRef.current.active) return;
                              const dx = ((e.clientX - portraitDragRef.current.startX) / 148) * 100;
                              const dy = ((e.clientY - portraitDragRef.current.startY) / 148) * 100;
                              const nx = Math.round(
                                clampWithRubberBand(portraitDragRef.current.origX + dx, -45, 45, 14, 0.55)
                              );
                              const ny = Math.round(
                                clampWithRubberBand(portraitDragRef.current.origY + dy, -45, 45, 14, 0.55)
                              );
                              updateDraft({
                                ...draft,
                                assets: { ...draft.assets, portraitOffsetX: nx, portraitOffsetY: ny },
                              });
                            }}
                            onPointerUp={() => {
                              portraitDragRef.current.active = false;
                              const clampedX = Math.max(-45, Math.min(45, draft.assets.portraitOffsetX ?? 0));
                              const clampedY = Math.max(-45, Math.min(45, draft.assets.portraitOffsetY ?? 0));
                              if (clampedX !== draft.assets.portraitOffsetX || clampedY !== draft.assets.portraitOffsetY) {
                                updateDraft({
                                  ...draft,
                                  assets: { ...draft.assets, portraitOffsetX: clampedX, portraitOffsetY: clampedY },
                                });
                              }
                            }}
                            style={{
                              width: 148,
                              height: 148,
                              borderRadius: 9999,
                              background: draft.colors.accentColor,
                              border: '2px solid var(--gray12)',
                              overflow: 'hidden',
                              display: 'flex',
                              alignItems: 'flex-end',
                              justifyContent: 'center',
                              cursor: 'grab',
                              userSelect: 'none',
                              touchAction: 'none',
                              flexShrink: 0,
                            }}
                          >
                            <img
                              src={String(val)}
                              alt="Draggable sticker positioning"
                              draggable={false}
                              style={{
                                width: '92%',
                                height: '92%',
                                objectFit: 'contain',
                                transform: `translate(${draft.assets.portraitOffsetX ?? 0}%, ${draft.assets.portraitOffsetY ?? 0}%) scale(${draft.assets.portraitScale ?? 1})`,
                                transformOrigin: 'center center',
                                pointerEvents: 'none',
                              }}
                            />
                          </div>

                          <div style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--gray11)' }}>
                              DRAG CIRCLE IMAGE TO POSITION ({draft.assets.portraitOffsetX ?? 0}%, {draft.assets.portraitOffsetY ?? 0}%)
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span className="mono" style={{ fontSize: '0.68rem' }}>ZOOM</span>
                              <input
                                type="range"
                                className="folio-slider"
                                min={0.5}
                                max={2.0}
                                step={0.05}
                                value={draft.assets.portraitScale ?? 1}
                                onChange={(e) =>
                                  updateDraft({
                                    ...draft,
                                    assets: { ...draft.assets, portraitScale: Number(e.target.value) },
                                  })
                                }
                              />
                              <span className="mono" style={{ fontSize: '0.7rem' }}>
                                {(draft.assets.portraitScale ?? 1).toFixed(2)}×
                              </span>
                            </div>
                            <input
                              className="admin-input"
                              placeholder="Click link URL (defaults to Instagram)"
                              value={draft.assets.portraitLinkUrl ?? ''}
                              onChange={(e) =>
                                updateDraft({
                                  ...draft,
                                  assets: { ...draft.assets, portraitLinkUrl: e.target.value },
                                })
                              }
                            />
                            <button
                              type="button"
                              className="mono-pill-btn"
                              style={{ alignSelf: 'flex-start' }}
                              onClick={() =>
                                updateDraft({
                                  ...draft,
                                  assets: {
                                    ...draft.assets,
                                    portraitOffsetX: 0,
                                    portraitOffsetY: 0,
                                    portraitScale: 1,
                                  },
                                })
                              }
                            >
                              <RotateCcw size={12} />
                              <span>Reset Position</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {entry.assetKind === 'backgroundWallpaper' && Boolean(val) && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            flexWrap: 'wrap',
                            padding: 10,
                            border: '1px solid var(--gray5)',
                            borderRadius: 10,
                            background: 'var(--gray1)',
                          }}
                        >
                          <img
                            src={String(val)}
                            alt="Uploaded wallpaper preview"
                            style={{ width: 96, height: 58, objectFit: 'cover', borderRadius: 6 }}
                          />
                          <button
                            type="button"
                            className="mono-pill-btn primary"
                            onClick={() => void handleMatchWallpaperColors()}
                          >
                            Match Site &amp; Ball Colors to Wallpaper
                          </button>
                        </div>
                      )}

                      {Boolean(val) && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                          <span className="mono" style={{ fontSize: '0.7rem', wordBreak: 'break-all' }}>
                            {String(val)}
                          </span>
                          <button
                            type="button"
                            className="mono-pill-btn"
                            onClick={() => updateDraft(setAtPath(draft, entry.path, ''))}
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {entry.control === 'skillLogos' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      <ClipboardFileZone
                        accept={entry.accept}
                        multiple
                        onFiles={(files) => void handleSkillLogosUpload(files)}
                        onError={(msg) => onFeedback(msg, true)}
                      >
                        <input
                          type="file"
                          multiple
                          accept={entry.accept}
                          onChange={(e) => {
                            if (e.target.files && e.target.files.length > 0) {
                              void handleSkillLogosUpload(e.target.files);
                              e.target.value = '';
                            }
                          }}
                        />
                      </ClipboardFileZone>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                        {(draft.assets.skillLogos ?? []).map((logoUrl, idx) => (
                          <div
                            key={`${logoUrl}-${idx}`}
                            style={{
                              position: 'relative',
                              width: 56,
                              height: 56,
                              borderRadius: 9999,
                              border: '1px solid var(--gray5)',
                              background: draft.colors.bgColor,
                              display: 'grid',
                              placeItems: 'center',
                              padding: 8,
                            }}
                          >
                            <img
                              src={logoUrl}
                              alt={`Skill logo ${idx + 1}`}
                              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                            />
                            <button
                              type="button"
                              aria-label="Remove skill logo"
                              onClick={() => {
                                const next = (draft.assets.skillLogos ?? []).filter((_, i) => i !== idx);
                                updateDraft({
                                  ...draft,
                                  assets: { ...draft.assets, skillLogos: next },
                                });
                              }}
                              style={{
                                position: 'absolute',
                                top: -5,
                                right: -5,
                                width: 20,
                                height: 20,
                                borderRadius: 9999,
                                border: '1px solid var(--gray12)',
                                background: '#ffffff',
                                color: '#111111',
                                fontSize: '12px',
                                lineHeight: 1,
                                cursor: 'pointer',
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        {(draft.assets.skillLogos ?? []).length === 0 && (
                          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray11)' }}>
                            No skill PNGs uploaded yet. Upload C, C++, Java, Python, React PNGs above.
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {(activeCategory === 'all' || activeCategory === 'media') &&
        (() => {
          const tokens = filterText.trim().toLowerCase().split(/\s+/).filter(Boolean);
          if (tokens.length === 0) return true;
          const haystack =
            'experience academics image framing card preview positioning offset zoom scale forest ecology srm class xii x logo crop';
          return tokens.every((tok) => haystack.includes(tok));
        })() && (
        <div className="admin-card" style={{ marginTop: '14px' }}>
          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray11)' }}>
            EXPERIENCE &amp; ACADEMICS IMAGE FRAMING
          </span>
          <h3 style={{ margin: '4px 0 12px', fontSize: '1.05rem' }}>
            Card Image Preview &amp; Positioning
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '12px' }}>
            {(
              [
                { key: 'experience', label: 'Experience — Forest Ecology', url: draft.assets.experienceImageUrl },
                { key: 'srm', label: 'Academics — SRM University AP', url: draft.assets.srmLogoUrl },
                { key: 'inter', label: 'Academics — Class XII', url: draft.assets.interLogoUrl },
                { key: 'school', label: 'Academics — Class X', url: draft.assets.schoolLogoUrl },
              ] as const
            )
              .filter((item) => Boolean(item.url))
              .map((item) => {
                const adj = draft.assets.imageAdjustments?.[item.key] ?? {
                  offsetX: 0,
                  offsetY: 0,
                  scale: 1,
                };
                const setAdj = (nextAdj: { offsetX: number; offsetY: number; scale: number }) => {
                  updateDraft({
                    ...draft,
                    assets: {
                      ...draft.assets,
                      imageAdjustments: {
                        ...(draft.assets.imageAdjustments ?? {}),
                        [item.key]: nextAdj,
                      },
                    },
                  });
                };
                return (
                  <div
                    key={item.key}
                    style={{
                      border: '1px solid var(--gray5)',
                      borderRadius: 10,
                      padding: 12,
                      background: 'var(--gray1)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 600 }}>
                      {item.label}
                    </span>
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '16 / 10',
                        borderRadius: 8,
                        overflow: 'hidden',
                        border: '1px solid var(--gray5)',
                        background: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <img
                        src={item.url}
                        alt={item.label}
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'contain',
                          transform: `translate(${adj.offsetX}%, ${adj.offsetY}%) scale(${adj.scale})`,
                          transformOrigin: 'center center',
                        }}
                      />
                    </div>
                    <label className="mono" style={{ fontSize: '0.66rem', display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span>X</span>
                      <input
                        type="range"
                        className="folio-slider"
                        min={-40}
                        max={40}
                        value={adj.offsetX}
                        onChange={(e) => setAdj({ ...adj, offsetX: Number(e.target.value) })}
                      />
                      <span>{adj.offsetX}%</span>
                    </label>
                    <label className="mono" style={{ fontSize: '0.66rem', display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span>Y</span>
                      <input
                        type="range"
                        className="folio-slider"
                        min={-40}
                        max={40}
                        value={adj.offsetY}
                        onChange={(e) => setAdj({ ...adj, offsetY: Number(e.target.value) })}
                      />
                      <span>{adj.offsetY}%</span>
                    </label>
                    <label className="mono" style={{ fontSize: '0.66rem', display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span>ZOOM</span>
                      <input
                        type="range"
                        className="folio-slider"
                        min={0.5}
                        max={2.0}
                        step={0.05}
                        value={adj.scale}
                        onChange={(e) => setAdj({ ...adj, scale: Number(e.target.value) })}
                      />
                      <span>{adj.scale.toFixed(2)}×</span>
                    </label>
                    <button
                      type="button"
                      className="mono-pill-btn"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() => setAdj({ offsetX: 0, offsetY: 0, scale: 1 })}
                    >
                      <RotateCcw size={12} />
                      <span>Reset</span>
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {(activeCategory === 'all' || activeCategory === 'game') &&
        (() => {
          const tokens = filterText.trim().toLowerCase().split(/\s+/).filter(Boolean);
          if (tokens.length === 0) return true;
          const haystack =
            'v3 v3.4 game studio rollback checkpoint safety net version skies weather z-axis card forward focus island';
          return tokens.every((tok) => haystack.includes(tok));
        })() && (
        <div className="admin-card" style={{ marginTop: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
            <div>
              <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray11)' }}>
                GAME (V3) STUDIO &amp; VERSION ROLLBACK SAFETY NET
              </span>
              <h3 style={{ margin: '4px 0 6px', fontSize: '1.08rem' }}>
                Six Islands Interactive World Controls &amp; Checkpoints
              </h3>
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(
                [
                  { label: 'Launch V3.4 (Six Islands) ↗', href: '/?preview=v3.4' },
                  { label: 'V3.3 (Village) ↗', href: '/?preview=v3.3' },
                  { label: 'V3.2 (ASCII) ↗', href: '/?preview=v3.2' },
                  { label: 'V3.1 (Win98) ↗', href: '/?preview=v3.1' },
                ] as const
              ).map((vLink, idx) => (
                <a
                  key={vLink.href}
                  href={vLink.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={idx === 0 ? 'mono-pill-btn primary' : 'mono-pill-btn'}
                >
                  {vLink.label}
                </a>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginTop: '12px' }}>
            <div style={{ border: '1px solid var(--gray5)', borderRadius: 10, padding: 10, background: 'var(--gray1)' }}>
              <label className="mono" style={{ fontSize: '0.7rem', fontWeight: 700, display: 'block', marginBottom: 6 }}>
                WEATHER EFFECTS ({draft.layout.enableWeatherEffects ? 'ON' : 'OFF'})
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                <input
                  type="checkbox"
                  checked={Boolean(draft.layout.enableWeatherEffects)}
                  onChange={(e) =>
                    updateDraft({
                      ...draft,
                      layout: { ...draft.layout, enableWeatherEffects: e.target.checked },
                    })
                  }
                />
                <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>Enable Weather in V2 &amp; V3</span>
              </div>
              <select
                className="admin-input"
                value={draft.layout.weatherMode || 'fall'}
                onChange={(e) =>
                  updateDraft({
                    ...draft,
                    layout: {
                      ...draft.layout,
                      weatherMode: e.target.value as SiteCustomizationConfig['layout']['weatherMode'],
                    },
                  })
                }
              >
                <option value="cherry-blossom">Spring / Cherry Blossom</option>
                <option value="rain">Rain Storm</option>
                <option value="fall">Autumn / Fall</option>
                <option value="snow">Winter Snow</option>
                <option value="fireflies">Fireflies / Summer Night</option>
              </select>
            </div>

            <div style={{ border: '1px solid var(--gray5)', borderRadius: 10, padding: 10, background: 'var(--gray1)' }}>
              <label className="mono" style={{ fontSize: '0.7rem', fontWeight: 700, display: 'block', marginBottom: 6 }}>
                CARD Z-AXIS FORWARD FOCUS ({draft.layout.dialCardForwardZ ?? 115}PX)
              </label>
              <input
                type="range"
                className="folio-slider"
                min={0}
                max={260}
                step={5}
                value={draft.layout.dialCardForwardZ ?? 115}
                onChange={(e) =>
                  updateDraft({
                    ...draft,
                    layout: { ...draft.layout, dialCardForwardZ: Number(e.target.value) },
                  })
                }
              />
              <div style={{ fontSize: '0.75rem', color: 'var(--gray11)', marginTop: 6 }}>
                Brings the active middle card closer toward viewer POV inside banner &amp; V2 modals.
              </div>
            </div>

            <div style={{ border: '1px solid var(--gray5)', borderRadius: 10, padding: 10, background: 'var(--gray1)' }}>
              <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 700, display: 'block', marginBottom: 6 }}>
                GAME VERSION ROLLBACK SAFETY NET
              </span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                <button
                  type="button"
                  className="mono-pill-btn primary"
                  disabled={saving}
                  onClick={() => {
                    const tag = `v3-checkpoint-${new Date().toISOString().slice(11, 16).replace(':', '')}`;
                    void handleSaveVersion(tag);
                  }}
                >
                  Save V3 Snapshot
                </button>
                <button
                  type="button"
                  className="mono-pill-btn"
                  onClick={() =>
                    updateDraft({
                      ...draft,
                      layout: {
                        ...draft.layout,
                        dialCardForwardZ: 115,
                        v3SlideOrder: [...DEFAULT_SLIDE_ORDER],
                        v3IslandSlideMap: { ...DEFAULT_SITE_CUSTOMIZATION.layout.v3IslandSlideMap },
                      },
                      assets: {
                        ...draft.assets,
                        v3SkinUrl: '',
                        v3Backgrounds: { ...DEFAULT_SITE_CUSTOMIZATION.assets.v3Backgrounds },
                      },
                    })
                  }
                >
                  Reset V3 Defaults
                </button>
              </div>
              {versions.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 92, overflowY: 'auto' }}>
                  {versions.slice(0, 5).map((v) => (
                    <div key={v.version_tag} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
                      <span className="mono">v{v.version_tag}</span>
                      <button
                        type="button"
                        className="mono-pill-btn"
                        style={{ padding: '2px 8px', fontSize: '0.68rem' }}
                        disabled={saving}
                        onClick={() => void handleRestoreVersion(v.version_tag)}
                      >
                        Rollback ↺
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {(activeCategory === 'all' || activeCategory === 'game' || activeCategory === 'media' || activeCategory === 'layout') &&
        (() => {
          const tokens = filterText.trim().toLowerCase().split(/\s+/).filter(Boolean);
          if (tokens.length === 0) return true;
          const haystack =
            'v3 v3.4 player model skin minecraft 64x64 dual layer overlay hat jacket sleeves pants uv template prompt generator skies game character';
          return tokens.every((tok) => haystack.includes(tok));
        })() && (
        <div className="admin-card" style={{ marginTop: '14px' }}>
          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray11)' }}>
            V3 PLAYER MODEL &amp; 64×64 SKIN STUDIO
          </span>
          <h3 style={{ margin: '4px 0 8px', fontSize: '1.05rem' }}>
            Minecraft-Style Dual-Layer Character Skin &amp; Overlay Layers
          </h3>
          <p style={{ margin: '0 0 12px', color: 'var(--gray11)', fontSize: '0.84rem', lineHeight: 1.45 }}>
            Import any standard <strong>64×64 PNG</strong> skin (with transparent outer-layer pixels for Hat/Hair, Jacket, Sleeves, and Pants).
            Applied with crisp <code>NearestFilter</code> pixel art on the V3 Six Islands protagonist.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <img
                src={draft.assets.v3SkinUrl || createDefaultSkinDataUrl()}
                alt="Current 64x64 V3 player skin sheet"
                style={{
                  width: 84,
                  height: 84,
                  imageRendering: 'pixelated',
                  border: '1.5px solid var(--gray7)',
                  borderRadius: 10,
                  background: '#e5eef5',
                }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <label className="mono-pill-btn primary" style={{ cursor: 'pointer' }}>
                    <span>Upload 64×64 PNG Skin</span>
                    <input
                      type="file"
                      accept="image/png"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleAssetUpload('v3Skin', file);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                  {draft.assets.v3SkinUrl && (
                    <button
                      type="button"
                      className="mono-pill-btn"
                      onClick={() =>
                        updateDraft({
                          ...draft,
                          assets: { ...draft.assets, v3SkinUrl: '' },
                        })
                      }
                    >
                      Use Default Skin
                    </button>
                  )}
                  <button
                    type="button"
                    className="mono-pill-btn"
                    onClick={() => {
                      const a = document.createElement('a');
                      a.href = createBlankUvTemplateDataUrl();
                      a.download = 'minecraft_64x64_uv_template.png';
                      a.click();
                    }}
                  >
                    Download 64×64 UV Template
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center', fontSize: '0.82rem' }}>
                  {(['hat', 'jacket', 'sleeves', 'pants'] as const).map((layerKey) => {
                    const currentOverlay = draft.layout.v3SkinOverlay ?? {
                      hat: true,
                      jacket: true,
                      sleeves: true,
                      pants: true,
                    };
                    return (
                      <label
                        key={layerKey}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}
                      >
                        <input
                          type="checkbox"
                          checked={currentOverlay[layerKey]}
                          onChange={(e) =>
                            updateDraft({
                              ...draft,
                              layout: {
                                ...draft.layout,
                                v3SkinOverlay: {
                                  ...currentOverlay,
                                  [layerKey]: e.target.checked,
                                },
                              },
                            })
                          }
                        />
                        <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>3D {layerKey}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div
              style={{
                flex: '1 1 100%',
                border: '1px solid var(--gray5)',
                borderRadius: 10,
                padding: '10px 12px',
                background: 'var(--gray1)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                  AI SKIN GENERATOR PROMPT (GIVE THIS + YOUR REFERENCE IMAGE TO AN IMAGE AI)
                </span>
                <button
                  type="button"
                  className="mono-pill-btn"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(AI_MINECRAFT_SKIN_PROMPT);
                      setSkinPromptCopied(true);
                      window.setTimeout(() => setSkinPromptCopied(false), 1800);
                    } catch {
                      onFeedback('Copy clipboard permission denied — copy from box below.', true);
                    }
                  }}
                >
                  {skinPromptCopied ? 'Copied!' : 'Copy Prompt'}
                </button>
              </div>
              <textarea
                readOnly
                rows={5}
                value={AI_MINECRAFT_SKIN_PROMPT}
                onFocus={(e) => e.currentTarget.select()}
                style={{
                  width: '100%',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.72rem',
                  lineHeight: 1.45,
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--gray5)',
                  background: '#ffffff',
                  color: '#171717',
                  resize: 'vertical',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {(activeCategory === 'all' || activeCategory === 'game' || activeCategory === 'media' || activeCategory === 'layout') &&
        (() => {
          const tokens = filterText.trim().toLowerCase().split(/\s+/).filter(Boolean);
          if (tokens.length === 0) return true;
          const haystack =
            'v3 v3.4 seasonal backdrop background pan sky image weather spring cherry blossom rainy fall autumn snow summer night skies mountain';
          return tokens.every((tok) => haystack.includes(tok));
        })() && (
        <div className="admin-card" style={{ marginTop: '14px' }}>
          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray11)' }}>
            V3 SEASONAL SKY PAN BACKDROPS
          </span>
          <h3 style={{ margin: '4px 0 8px', fontSize: '1.05rem' }}>
            Weather-Synced Sky Panning Backdrops (Spring, Rain, Fall, Snow, Summer)
          </h3>
          <p style={{ margin: '0 0 12px', color: 'var(--gray11)', fontSize: '0.84rem', lineHeight: 1.45 }}>
            Displayed in the upper sky window behind the Six Islands &amp; Exhibition Banner during camera pans,
            automatically switching with the active V2 weather setting.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
            {(
              [
                {
                  key: 'spring',
                  uploadKind: 'v3BgSpring',
                  label: 'Spring / Cherry Blossom',
                  fallback: '/textures/v3_4/backgrounds/spring.jpg',
                },
                {
                  key: 'rainy',
                  uploadKind: 'v3BgRainy',
                  label: 'Rainy Storm',
                  fallback: '/textures/v3_4/backgrounds/rainy.jpg',
                },
                {
                  key: 'fall',
                  uploadKind: 'v3BgFall',
                  label: 'Fall / Autumn',
                  fallback: '/textures/v3_4/backgrounds/fall.jpg',
                },
                {
                  key: 'snow',
                  uploadKind: 'v3BgSnow',
                  label: 'Snow / Winter',
                  fallback: '/textures/v3_4/backgrounds/snow.jpg',
                },
                {
                  key: 'summer',
                  uploadKind: 'v3BgSummer',
                  label: 'Summer / Clear / Fireflies',
                  fallback: '/textures/v3_4/backgrounds/summer.jpg',
                },
                {
                  key: 'night',
                  uploadKind: 'v3BgNight',
                  label: 'Moonlit Night Mode',
                  fallback: '/textures/v3_4/backgrounds/night.jpg',
                },
              ] as const
            ).map((bg) => {
              const curUrl = draft.assets.v3Backgrounds?.[bg.key] || bg.fallback;
              return (
                <div
                  key={bg.key}
                  style={{
                    border: '1px solid var(--gray5)',
                    borderRadius: 10,
                    padding: 10,
                    background: 'var(--gray1)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 700 }}>
                    {bg.label}
                  </span>
                  <img
                    src={curUrl}
                    alt={`${bg.label} V3 backdrop`}
                    style={{
                      width: '100%',
                      height: 92,
                      objectFit: 'cover',
                      borderRadius: 7,
                      border: '1px solid var(--gray5)',
                    }}
                  />
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <label className="mono-pill-btn primary" style={{ cursor: 'pointer', fontSize: '0.72rem' }}>
                      <span>Upload</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleAssetUpload(bg.uploadKind, file);
                          e.currentTarget.value = '';
                        }}
                      />
                    </label>
                    {curUrl !== bg.fallback && (
                      <button
                        type="button"
                        className="mono-pill-btn"
                        style={{ fontSize: '0.72rem' }}
                        onClick={() =>
                          updateDraft({
                            ...draft,
                            assets: {
                              ...draft.assets,
                              v3Backgrounds: {
                                ...(draft.assets.v3Backgrounds ?? {}),
                                [bg.key]: bg.fallback,
                              },
                            },
                          })
                        }
                      >
                        Reset Default
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(activeCategory === 'all' || activeCategory === 'game' || activeCategory === 'turntable' || activeCategory === 'layout') &&
        (() => {
          const tokens = filterText.trim().toLowerCase().split(/\s+/).filter(Boolean);
          if (tokens.length === 0) return true;
          const haystack =
            'v3 v3.4 game island slide order assignment mapping banner skies plate profile projects certifications education skills resume';
          return tokens.every((tok) => haystack.includes(tok));
        })() && (
        <div className="admin-card" style={{ marginTop: '14px' }}>
          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--gray11)' }}>
            V3 GAME SLIDES &amp; ISLAND ASSIGNMENTS (INDEPENDENT FROM V2 MAIN)
          </span>
          <h3 style={{ margin: '4px 0 8px', fontSize: '1.05rem' }}>
            Assign Slides to Floating Islands 1–6 &amp; Customize V3 Slide Order
          </h3>
          <p style={{ margin: '0 0 12px', color: 'var(--gray11)', fontSize: '0.84rem', lineHeight: 1.45 }}>
            V2 Main Portfolio and V3 Six Islands manage independent slide orders starting from the same slide catalog.
            Reassign which slide opens for any of the six island pressure plates below.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginBottom: '14px' }}>
            {(
              [
                { plateId: 'profile', label: 'Island 1 (Bottom · Spawn)' },
                { plateId: 'projects', label: 'Island 2 (Lower Left)' },
                { plateId: 'certifications', label: 'Island 3 (Center Upper)' },
                { plateId: 'education', label: 'Island 4 (Right · Duck Pond)' },
                { plateId: 'skills', label: 'Island 5 (Upper Left · Waterfall)' },
                { plateId: 'resume', label: 'Island 6 (Top Right · Campfire)' },
              ] as const
            ).map((isl) => {
              const allSlideChoices: Array<{ id: string; label: string }> = [
                { id: 'bio', label: '01 · Profile / Bio' },
                { id: 'projects', label: '02 · Projects' },
                { id: 'academics', label: '03 · Education / Academics' },
                { id: 'credentials', label: '04 · Certifications' },
                { id: 'skills', label: '05 · Skills & Achievements' },
                { id: 'resume', label: '06 · Resume' },
                { id: 'contact', label: '07 · Contact' },
                { id: 'manifesto', label: '08 · Manifesto / Finale' },
                { id: 'experience', label: 'Legacy · Work Experience' },
                ...(draft.layout.customSlides ?? []).map((cs) => ({
                  id: cs.id,
                  label: `Custom · ${cs.label || cs.title}`,
                })),
              ];
              const curMap = draft.layout.v3IslandSlideMap ?? {
                profile: 'bio',
                projects: 'projects',
                certifications: 'credentials',
                education: 'academics',
                skills: 'skills',
                resume: 'resume',
              };
              return (
                <label
                  key={isl.plateId}
                  style={{
                    border: '1px solid var(--gray5)',
                    borderRadius: 9,
                    padding: '8px 10px',
                    background: 'var(--gray1)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <span className="mono" style={{ fontSize: '0.68rem', fontWeight: 700 }}>
                    {isl.label}
                  </span>
                  <select
                    className="admin-input"
                    value={curMap[isl.plateId] ?? 'bio'}
                    onChange={(e) =>
                      updateDraft({
                        ...draft,
                        layout: {
                          ...draft.layout,
                          v3IslandSlideMap: {
                            ...curMap,
                            [isl.plateId]: e.target.value,
                          },
                        },
                      })
                    }
                  >
                    {allSlideChoices.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>

          <div style={{ borderTop: '1px solid var(--gray4)', paddingTop: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 700 }}>
                V3 BANNER SLIDE ORDER (UP/DOWN REORDER)
              </span>
              <button
                type="button"
                className="mono-pill-btn"
                onClick={() =>
                  updateDraft({
                    ...draft,
                    layout: {
                      ...draft.layout,
                      v3SlideOrder: [...DEFAULT_SLIDE_ORDER],
                    },
                  })
                }
              >
                Reset V3 Order to Default
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(draft.layout.v3SlideOrder?.length ? draft.layout.v3SlideOrder : DEFAULT_SLIDE_ORDER).map(
                (sid, idx, arr) => {
                  const v3Meta = getV3SlideMeta(sid);
                  const isEditingV3 = editingV3SlideId === sid;
                  return (
                    <div
                      key={`${sid}-${idx}`}
                      style={{
                        border: '1px solid var(--gray5)',
                        borderRadius: 10,
                        background: 'var(--gray1)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '6px 10px',
                          gap: 8,
                        }}
                      >
                        <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                          {idx + 1}. {v3Meta.label || sid} {v3Meta.title ? `— ${v3Meta.title}` : ''}
                        </span>
                        <div style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                          <button
                            type="button"
                            className={`square-icon-btn ${isEditingV3 ? 'primary' : ''}`}
                            style={{ width: 26, height: 26 }}
                            onClick={() => setEditingV3SlideId(isEditingV3 ? null : sid)}
                            aria-label={`Edit V3 slide ${sid}`}
                            title="Edit V3 Game slide independently from V2"
                          >
                            <Pencil size={12} />
                          </button>
                          {idx > 0 && (
                            <button
                              type="button"
                              aria-label={`Move ${sid} left`}
                              className="mono-pill-btn"
                              style={{ padding: '2px 7px', fontSize: '0.7rem' }}
                              onClick={() => {
                                const next = [...arr];
                                const [moved] = next.splice(idx, 1);
                                next.splice(idx - 1, 0, moved!);
                                updateDraft({ ...draft, layout: { ...draft.layout, v3SlideOrder: next } });
                              }}
                            >
                              ↑
                            </button>
                          )}
                          {idx < arr.length - 1 && (
                            <button
                              type="button"
                              aria-label={`Move ${sid} right`}
                              className="mono-pill-btn"
                              style={{ padding: '2px 7px', fontSize: '0.7rem' }}
                              onClick={() => {
                                const next = [...arr];
                                const [moved] = next.splice(idx, 1);
                                next.splice(idx + 1, 0, moved!);
                                updateDraft({ ...draft, layout: { ...draft.layout, v3SlideOrder: next } });
                              }}
                            >
                              ↓
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditingV3 && (
                        <div
                          style={{
                            padding: '12px',
                            borderTop: '1px solid var(--gray5)',
                            background: '#ffffff',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                            gap: 8,
                          }}
                        >
                          <input
                            className="admin-input"
                            placeholder="Game Slide Title"
                            value={v3Meta.title ?? ''}
                            onChange={(e) => updateV3SlideMeta(sid, { title: e.target.value })}
                          />
                          <input
                            className="admin-input"
                            placeholder="Game Floating Label"
                            value={v3Meta.label ?? ''}
                            onChange={(e) => updateV3SlideMeta(sid, { label: e.target.value })}
                          />
                          <input
                            className="admin-input"
                            style={{ gridColumn: '1 / -1' }}
                            placeholder="Game Slide Description..."
                            value={v3Meta.description ?? ''}
                            onChange={(e) => updateV3SlideMeta(sid, { description: e.target.value })}
                          />
                          <select
                            className="admin-select"
                            value={v3Meta.icon ?? 'none'}
                            onChange={(e) => updateV3SlideMeta(sid, { icon: e.target.value as SlideIconId })}
                          >
                            {ICON_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <select
                            className="admin-select"
                            value={v3Meta.element ?? 'none'}
                            onChange={(e) =>
                              updateV3SlideMeta(sid, { element: e.target.value as SlideVisualElement })
                            }
                          >
                            {ELEMENT_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                Element: {opt.label}
                              </option>
                            ))}
                          </select>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <label className="mono" style={{ fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <span>BG</span>
                              <input
                                type="color"
                                className="folio-color-wheel"
                                value={v3Meta.bgColor || draft.colors.surfaceColor}
                                onChange={(e) => updateV3SlideMeta(sid, { bgColor: e.target.value })}
                              />
                            </label>
                            <label className="mono" style={{ fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <span>Accent</span>
                              <input
                                type="color"
                                className="folio-color-wheel"
                                value={v3Meta.accentColor || draft.colors.accentColor}
                                onChange={(e) => updateV3SlideMeta(sid, { accentColor: e.target.value })}
                              />
                            </label>
                            {(draft.layout.v3SlideMeta ?? {})[sid] && (
                              <button
                                type="button"
                                className="mono-pill-btn"
                                style={{ fontSize: '0.68rem', padding: '2px 8px' }}
                                onClick={() => {
                                  const nextMap = { ...(draft.layout.v3SlideMeta ?? {}) };
                                  delete nextMap[sid];
                                  updateDraft({
                                    ...draft,
                                    layout: { ...draft.layout, v3SlideMeta: nextMap },
                                  });
                                }}
                              >
                                Inherit V2
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }
              )}
            </div>
          </div>

          {islandDrafts.length > 0 && (
            <div style={{ borderTop: '1px solid var(--gray4)', paddingTop: '14px', marginTop: '14px' }}>
              <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, display: 'block', marginBottom: 8 }}>
                SIX ISLANDS CONTENT &amp; PRESSURE PLATES (UNIFIED DRAFT · UNDO/REDO · PUBLISHES ON SAVE CHANGES)
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                {islandDrafts.map((isl) => (
                  <div
                    key={isl.island_key}
                    style={{
                      border: '1px solid var(--gray5)',
                      borderRadius: 10,
                      padding: 10,
                      background: 'var(--gray1)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="mono" style={{ fontSize: '0.68rem', fontWeight: 800 }}>
                        ISLAND 0{isl.island_number} · {isl.island_key}
                      </span>
                      <label style={{ fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={(isl.published ?? 1) === 1}
                          onChange={(e) =>
                            updateIslandDraft(isl.island_key, { published: e.target.checked ? 1 : 0 })
                          }
                        />
                        <span>Published</span>
                      </label>
                    </div>
                    <input
                      className="admin-input"
                      placeholder="Island Title"
                      value={isl.title}
                      onChange={(e) => updateIslandDraft(isl.island_key, { title: e.target.value })}
                    />
                    <input
                      className="admin-input"
                      placeholder="Pressure Plate Label"
                      value={isl.plate_label}
                      onChange={(e) => updateIslandDraft(isl.island_key, { plate_label: e.target.value })}
                    />
                    <input
                      className="admin-input"
                      placeholder="Subtitle"
                      value={isl.subtitle}
                      onChange={(e) => updateIslandDraft(isl.island_key, { subtitle: e.target.value })}
                    />
                    <textarea
                      className="admin-input"
                      rows={2}
                      placeholder="Overview summary..."
                      value={isl.overview_summary}
                      onChange={(e) => updateIslandDraft(isl.island_key, { overview_summary: e.target.value })}
                    />
                    <textarea
                      className="admin-input"
                      rows={2}
                      placeholder="Detail notes..."
                      value={isl.detail_notes}
                      onChange={(e) => updateIslandDraft(isl.island_key, { detail_notes: e.target.value })}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {confirmPublishOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-publish-title"
          onClick={() => setConfirmPublishOpen(false)}
        >
          <div className="modal-panel" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <h3 id="confirm-publish-title" style={{ margin: '0 0 8px', fontSize: '1.15rem' }}>
              Publish Customization Changes?
            </h3>
            <p style={{ margin: '0 0 18px', color: 'var(--gray11)', fontSize: '0.92rem', lineHeight: 1.5 }}>
              This will save your current draft and publish it live to the portfolio.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="mono-pill-btn"
                onClick={() => setConfirmPublishOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="mono-pill-btn primary"
                disabled={saving}
                onClick={() => void executeSave()}
              >
                {saving ? 'Publishing...' : 'Confirm & Publish'}
              </button>
            </div>
          </div>
        </div>
      )}

      <AdminFloatingSaveBar
        saving={saving}
        dirty={isDirty}
        previewOpen={previewOpen}
        onTogglePreview={() => setPreviewOpen((prev) => !prev)}
        onSave={handleSave}
        onReset={handleReset}
        onUndo={handleUndo}
        canUndo={undoStack.length > 0}
        versions={versions}
        onSaveVersion={handleSaveVersion}
        onRestoreVersion={handleRestoreVersion}
        saveLabel="Save Changes"
      />
      </div>
    </div>
  );
}
