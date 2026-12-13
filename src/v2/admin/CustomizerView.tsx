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
  DEFAULT_SLIDE_ORDER,
  resolveBuiltinSlideDefaults,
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
import { SlideIconGlyph, SlidePresetDecoration } from '../components/SlideVisualDecoration';
import { apiRequest } from '../lib/api';
import {
  applyCustomizationTokens,
  CUSTOMIZER_CATALOG,
  DEFAULT_SITE_CUSTOMIZATION,
  getV2CustomizationCssVars,
  THEME_PRESETS,
} from '../lib/customization';
import type { AdminOverviewResponse } from '../lib/types';
import { renderStickerWithContrastOutline } from '../lib/stickerHalo';
import { bakeSkillLogoSpriteSheet } from '../lib/sphereLogoBake';
import { clampWithRubberBand } from '../lib/physicalResistance';
import { extractWallpaperPalette } from '../lib/wallpaperPalette';
import { CustomizerPreview } from './CustomizerPreview';
import { HomePage as V2LiveHomePage } from '../pages/HomePage';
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
  experience: '02. Work Experience (Lab)',
  projects: '03. Projects',
  academics: '04. Academics',
  credentials: '05. Credentials',
  resume: '06. Resume',
  contact: '07. Contact',
  manifesto: '08. Manifesto',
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
  const [activeCategory, setActiveCategory] = useState<string>(
    searchParams.get('category') || 'all'
  );
  const [filterText, setFilterText] = useState(searchParams.get('q') || '');
  const [dragSlideIdx, setDragSlideIdx] = useState<number | null>(null);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [undoStack, setUndoStack] = useState<SiteCustomizationConfig[]>([]);
  const [redoStack, setRedoStack] = useState<SiteCustomizationConfig[]>([]);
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
    () => JSON.stringify(draft) !== JSON.stringify(customization),
    [draft, customization]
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
    applyCustomizationTokens(merged);
  }, [customization]);

  useEffect(() => {
    const cat = searchParams.get('category');
    const q = searchParams.get('q');
    if (cat) setActiveCategory(cat);
    if (q !== null) setFilterText(q);
  }, [searchParams]);

  const updateDraft = (next: SiteCustomizationConfig, opts?: { skipHistory?: boolean }) => {
    if (!opts?.skipHistory) {
      setUndoStack((prev) => [...prev.slice(-49), draft]);
      setRedoStack([]);
    }
    setDraft(next);
    applyCustomizationTokens(next);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-49), draft]);
    setDraft(prev);
    applyCustomizationTokens(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-49), draft]);
    setDraft(next);
    applyCustomizationTokens(next);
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
    const nextCustomSlides = (draft.layout.customSlides ?? []).filter((c) => c.id !== removed);
    updateDraft({
      ...draft,
      layout: {
        ...draft.layout,
        slideOrder: current,
        customSlides: nextCustomSlides,
      },
    });
  };

  const restoreBuiltinSlide = (sid: SlideId) => {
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
      return {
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
      await onRefresh();
      onFeedback('Site customization saved and published live.');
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
    kind: 'portrait' | 'banner' | 'resumePdf' | 'tubLogo' | 'backgroundWallpaper',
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
                  onClick={() => setPreviewIntro((prev) => !prev)}
                  style={{
                    padding: '4px 9px',
                    borderRadius: '9999px',
                    border: '1px solid rgba(255,255,255,0.25)',
                    background: previewIntro ? '#f59e0b' : 'transparent',
                    color: previewIntro ? '#09090b' : '#f8fafc',
                    cursor: 'pointer',
                    font: 'inherit',
                    fontWeight: 700,
                  }}
                >
                  {previewIntro ? 'Hide Intro Tub' : 'Darkroom Intro'}
                </button>
                {previewSlides.map((sid, idx) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      setPreviewIntro(false);
                      setPreviewSlideIdx(idx);
                    }}
                    style={{
                      padding: '4px 8px',
                      borderRadius: '9999px',
                      border: '1px solid rgba(255,255,255,0.2)',
                      background:
                        !previewIntro && previewSlideIdx === idx
                          ? '#ffffff'
                          : 'rgba(255,255,255,0.06)',
                      color:
                        !previewIntro && previewSlideIdx === idx ? '#09090b' : '#e2e8f0',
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
                  }}
                />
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
                        value={String(val ?? '#000000')}
                        onChange={(e) => updateDraft(setAtPath(draft, entry.path, e.target.value))}
                      />
                      <input
                        className="admin-input mono"
                        value={String(val ?? '')}
                        onChange={(e) => updateDraft(setAtPath(draft, entry.path, e.target.value))}
                      />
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
                    <input
                      className="admin-input"
                      value={String(val ?? '')}
                      onChange={(e) => updateDraft(setAtPath(draft, entry.path, e.target.value))}
                    />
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
                                  onClick={() => setEditingSlideId(isEditing ? null : sid)}
                                  aria-label="Edit slide appearance"
                                  title="Edit slide title, description, icon, color & elements"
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
                                  gridTemplateColumns: '160px 1fr',
                                  gap: '12px',
                                }}
                              >
                                {/* Live 1:1 Slide Card Mini-Replica matching HomePage */}
                                <div
                                  style={{
                                    position: 'relative',
                                    height: 112,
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
                                  {/* Only render SlidePresetDecoration if non-builtin or non-default element */}
                                  {!(sid === 'experience' && meta.element === 'circle') && (
                                    <SlidePresetDecoration
                                      element={meta.element}
                                      accentColor={meta.accentColor || draft.colors.accentColor}
                                      compact
                                    />
                                  )}
                                  {sid === 'experience' && meta.element === 'circle' && (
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
                                      <PixelBitmapIcon
                                        src={BUILTIN_SLIDE_BITMAP_ICONS.experience!}
                                        size={24}
                                        color={draft.colors.inkColor}
                                      />
                                    </div>
                                  )}
                                  {sid === 'bio' && draft.layout.showPortrait && (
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
                                  <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                                    {BUILTIN_SLIDE_BITMAP_ICONS[sid as BuiltinSlideId] ? (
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
                                    )}
                                    <span className="mono" style={{ fontSize: '0.58rem', opacity: 0.72, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {meta.label || sid.toUpperCase()}
                                    </span>
                                  </div>
                                  <div style={{ position: 'relative', zIndex: 2, maxWidth: sid === 'experience' || sid === 'bio' ? '64%' : '100%' }}>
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
                                    {meta.description && (
                                      <div style={{ fontSize: '0.62rem', opacity: 0.78, marginTop: 2, lineHeight: 1.2 }}>
                                        {meta.description.slice(0, 52)}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                                  <input
                                    className="admin-input"
                                    placeholder="Slide Title"
                                    value={meta.title ?? ''}
                                    onChange={(e) => updateSlideMeta(sid, { title: e.target.value })}
                                  />
                                  <input
                                    className="admin-input"
                                    placeholder="Floating Label"
                                    value={meta.label ?? ''}
                                    onChange={(e) => updateSlideMeta(sid, { label: e.target.value })}
                                  />
                                  <input
                                    className="admin-input"
                                    style={{ gridColumn: '1 / -1' }}
                                    placeholder="Slide Description..."
                                    value={meta.description ?? ''}
                                    onChange={(e) => updateSlideMeta(sid, { description: e.target.value })}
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
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Restore any removed built-in slides */}
                      {DEFAULT_SLIDE_ORDER.some((sid) => !(draft.layout.slideOrder || []).includes(sid)) && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                          {DEFAULT_SLIDE_ORDER.filter(
                            (sid) => !(draft.layout.slideOrder || []).includes(sid)
                          ).map((sid) => (
                            <button
                              key={sid}
                              type="button"
                              className="mono-pill-btn"
                              onClick={() => restoreBuiltinSlide(sid)}
                            >
                              + Restore {sid}
                            </button>
                          ))}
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

      {(activeCategory === 'all' || activeCategory === 'media') && (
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
