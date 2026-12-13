import React, { useMemo, useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { PublicPortfolioData, SiteCustomization } from '../types/portfolio';
import { ColorWheelPicker } from './ColorWheelPicker';
import { ClipboardFileZone } from './ClipboardFileZone';
import { AdminFloatingSaveBar } from './AdminFloatingSaveBar';
import {
  AdminLivePreviewFrame,
  PreviewViewportMode,
} from './AdminLivePreviewFrame';
import { NavBar } from './NavBar';
import { PortfolioSections } from './PortfolioSections';
import {
  CUSTOMIZER_CATEGORIES,
  CustomizerCategory,
  DEFAULT_CUSTOMIZATION,
  getHexContrastRatio,
  getV1CustomizationCssVars,
  PALETTE_PRESETS,
  resolveV1ContrastPalette,
  searchCustomizableFields,
} from '../utils/customizerCatalog';

interface FrontendCustomizerStudioProps {
  draft: SiteCustomization;
  savedCustomization?: SiteCustomization;
  previewPortfolioData?: PublicPortfolioData;
  onChangeDraft: (next: SiteCustomization) => void;
  onSave: () => Promise<void>;
  onResetAll: () => Promise<void>;
  onUploadSiteAsset?: (
    kind: 'portrait' | 'banner' | 'resume',
    file: File
  ) => Promise<string | null>;
  saving: boolean;
  initialQuery?: string;
}

const QUICK_SEARCH_TERMS = [
  'hero title',
  'portrait',
  'banner',
  'resume',
  'colors',
  'beige',
  'marquee',
  'internship',
  'social links',
];

const ASSET_FIELD_META: Partial<
  Record<
    keyof SiteCustomization,
    { kind: 'portrait' | 'banner' | 'resume'; accept: string; buttonLabel: string }
  >
> = {
  heroPortraitUrl: {
    kind: 'portrait',
    accept: '.png,.jpg,.jpeg,.webp',
    buttonLabel: 'UPLOAD PORTRAIT PNG / IMAGE',
  },
  heroBannerUrl: {
    kind: 'banner',
    accept: '.png,.jpg,.jpeg,.webp',
    buttonLabel: 'UPLOAD HERO BANNER IMAGE',
  },
  resumePdfUrl: {
    kind: 'resume',
    accept: '.pdf',
    buttonLabel: 'UPLOAD RESUME PDF',
  },
};

export const FrontendCustomizerStudio: React.FC<
  FrontendCustomizerStudioProps
> = ({
  draft,
  savedCustomization,
  previewPortfolioData,
  onChangeDraft,
  onSave,
  onResetAll,
  onUploadSiteAsset,
  saving,
  initialQuery = '',
}) => {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [activeCategory, setActiveCategory] =
    useState<CustomizerCategory>('all');
  const [uploadingAssetKind, setUploadingAssetKind] = useState<string | null>(
    null
  );
  const [previewOpen, setPreviewOpen] = useState(true);
  const [previewViewport, setPreviewViewport] =
    useState<PreviewViewportMode>('desktop');
  const [previewExpanded, setPreviewExpanded] = useState(false);

  const isDirty = useMemo(
    () =>
      savedCustomization
        ? JSON.stringify(draft) !== JSON.stringify(savedCustomization)
        : false,
    [draft, savedCustomization]
  );
  type ColorSlotKey =
    | 'primaryBg'
    | 'secondaryBg'
    | 'accentColor'
    | 'accentSecondary'
    | 'heroHaloColor'
    | 'bottomBarColor'
    | 'navPillBgColor'
    | 'navPillTextColor'
    | 'navPillActiveBgColor'
    | 'navPillActiveTextColor'
    | 'ctaButtonBgColor'
    | 'ctaButtonTextColor';

  const [activeWheelSlot, setActiveWheelSlot] = useState<ColorSlotKey | null>(
    null
  );

  const resolvedContrast = useMemo(
    () => resolveV1ContrastPalette(draft),
    [draft]
  );

  const getEffectiveColorHex = (key: ColorSlotKey): string => {
    const raw = String(draft[key] || '').trim();
    if (/^#[0-9A-Fa-f]{6}$/.test(raw)) return raw.toUpperCase();
    if (key === 'navPillBgColor') return resolvedContrast.navPillBg.toUpperCase();
    if (key === 'navPillTextColor') return resolvedContrast.navPillText.toUpperCase();
    if (key === 'navPillActiveBgColor') return resolvedContrast.navActiveBg.toUpperCase();
    if (key === 'navPillActiveTextColor') return resolvedContrast.navActiveText.toUpperCase();
    if (key === 'ctaButtonBgColor') return resolvedContrast.ctaBtnBg.toUpperCase();
    if (key === 'ctaButtonTextColor') return resolvedContrast.ctaBtnText.toUpperCase();
    return (draft.accentColor || '#D96B43').toUpperCase();
  };

  const COLOR_SLOTS: Array<{
    key: ColorSlotKey;
    short: string;
    label: string;
  }> = [
    { key: 'primaryBg', short: 'PRIMARY', label: 'Primary Deep Color' },
    { key: 'secondaryBg', short: 'SECONDARY', label: 'Secondary Surface Color' },
    { key: 'accentColor', short: 'ACCENT 1', label: 'Primary Accent Color' },
    { key: 'accentSecondary', short: 'ACCENT 2', label: 'Secondary Accent Color' },
    { key: 'heroHaloColor', short: 'HERO HALO', label: 'Hero PNG & Title Halo' },
    { key: 'bottomBarColor', short: 'BOTTOM BAR', label: 'Bottom Progress Bar' },
    { key: 'navPillBgColor', short: 'NAV PILL BG', label: 'Top Center Nav Pill Background' },
    { key: 'navPillTextColor', short: 'NAV PILL TEXT', label: 'Top Center Nav Pill Text' },
    { key: 'ctaButtonBgColor', short: 'CTA BG', label: 'Contact CTA Pill Background' },
    { key: 'ctaButtonTextColor', short: 'CTA TEXT', label: 'Contact CTA Pill Text' },
  ];

  React.useEffect(() => {
    if (initialQuery) {
      setSearchQuery(initialQuery);
      setActiveCategory('all');
    }
  }, [initialQuery]);

  const rankedFields = useMemo(
    () => searchCustomizableFields(searchQuery, activeCategory, draft),
    [searchQuery, activeCategory, draft]
  );

  const updateField = <K extends keyof SiteCustomization>(
    key: K,
    value: SiteCustomization[K]
  ) => {
    if (key === 'accentColor') {
      const prevAccent = (draft.accentColor || '#D96B43').toUpperCase();
      const prevHalo = (draft.heroHaloColor || prevAccent).toUpperCase();
      const prevBottom = (draft.bottomBarColor || prevAccent).toUpperCase();
      const nextAccent = String(value);
      onChangeDraft({
        ...draft,
        accentColor: nextAccent,
        ...(prevHalo === prevAccent ? { heroHaloColor: nextAccent } : {}),
        ...(prevBottom === prevAccent ? { bottomBarColor: nextAccent } : {}),
      });
      return;
    }
    onChangeDraft({
      ...draft,
      [key]: value,
    });
  };

  const showPresets =
    activeCategory === 'all' ||
    activeCategory === 'colors' ||
    /color|theme|palette|bg|maroon|alabaster/i.test(searchQuery);

  return (
    <section
      className="vm-customizer-studio"
      aria-labelledby="customizer-studio-heading"
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          gap: '16px',
          marginBottom: '20px',
        }}
      >
        <div>
          <span className="vm-section-kicker">
            00 // FRONTEND AESTHETICS &amp; TEXT STUDIO
          </span>
          <h2
            id="customizer-studio-heading"
            className="vm-section-title"
            style={{ fontSize: 'clamp(26px, 3.6vw, 48px)' }}
          >
            CUSTOMIZE SITE
          </h2>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="vm-btn-pill-dark vm-btn-pill-outline-dark"
            disabled={saving}
            onClick={onResetAll}
          >
            <RotateCcw size={13} style={{ marginRight: '6px' }} />
            RESET ALL DEFAULTS
          </button>
          <button
            type="button"
            className="vm-btn-pill-dark"
            disabled={saving}
            onClick={onSave}
          >
            <SlidersHorizontal size={13} style={{ marginRight: '6px' }} />
            {saving ? 'SAVING…' : 'SAVE & PUBLISH'}
          </button>
        </div>
      </div>

      {/* Live Preview Strip — Click any color pill to open the Color Wheel */}
      <div className="vm-live-preview-strip" aria-label="Live theme preview">
        <div>
          <div className="font-mono-meta" style={{ fontSize: '11px', opacity: 0.78 }}>
            LIVE PREVIEW // CLICK ANY COLOR PILL TO ADJUST ON THE COLOR WHEEL
          </div>
          <div
            className="font-display"
            style={{ fontSize: 'clamp(22px, 3vw, 34px)', marginTop: '4px' }}
          >
            {draft.heroTitleLine1} {draft.heroTitleLine2}
          </div>
        </div>
        <div className="vm-tag-row">
          {COLOR_SLOTS.map((slot) => {
            const hexVal = String(draft[slot.key] || '#D96B43').toUpperCase();
            const isSelected = activeWheelSlot === slot.key;
            return (
              <button
                key={slot.key}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  setActiveWheelSlot(isSelected ? null : slot.key)
                }
                className="vm-pill-tag vm-pill-tag-light"
                style={{
                  cursor: 'pointer',
                  backgroundColor: isSelected ? hexVal : 'transparent',
                  borderColor: hexVal === draft.primaryBg.toUpperCase() ? draft.secondaryBg : hexVal,
                  color: isSelected ? draft.secondaryBg : draft.secondaryBg,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '10px',
                    height: '10px',
                    borderRadius: '9999px',
                    backgroundColor: hexVal,
                    border: '1px solid currentColor',
                    display: 'inline-block',
                  }}
                />
                {slot.short} {hexVal}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Color Wheel + 4-Tone Theme Preview Panel */}
      {activeWheelSlot && (
        <div
          className="vm-wheel-panel"
          role="region"
          aria-label="Interactive Theme Color Wheel"
        >
          <div className="vm-wheel-panel-head">
            <div>
              <span className="vm-section-kicker" style={{ marginBottom: '4px' }}>
                COLOR WHEEL TUNER //{' '}
                {COLOR_SLOTS.find((s) => s.key === activeWheelSlot)?.label.toUpperCase()}
              </span>
              <div className="vm-tag-row">
                {COLOR_SLOTS.map((slot) => (
                  <button
                    key={slot.key}
                    type="button"
                    className="vm-filter-pill"
                    aria-pressed={activeWheelSlot === slot.key}
                    onClick={() => setActiveWheelSlot(slot.key)}
                  >
                    {slot.short}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="vm-btn-pill-dark"
                disabled={saving}
                onClick={onSave}
              >
                {saving ? 'SAVING…' : 'SAVE & PUBLISH COLORS'}
              </button>
              <button
                type="button"
                className="vm-btn-pill-dark vm-btn-pill-outline-dark"
                onClick={() => setActiveWheelSlot(null)}
              >
                <X size={13} style={{ marginRight: '4px' }} />
                CLOSE WHEEL
              </button>
            </div>
          </div>

          <div className="vm-wheel-panel-grid">
            <ColorWheelPicker
              hex={getEffectiveColorHex(activeWheelSlot)}
              label={
                COLOR_SLOTS.find((s) => s.key === activeWheelSlot)?.short || ''
              }
              onChangeHex={(nextHex) =>
                updateField(
                  activeWheelSlot,
                  nextHex as SiteCustomization[typeof activeWheelSlot]
                )
              }
            />

            {/* Live Multi-Tone Card Preview showing Primary + Secondary + Both Accents */}
            <div
              className="vm-wheel-preview-card"
              style={{
                backgroundColor: draft.primaryBg,
                color: draft.secondaryBg,
                borderColor: draft.accentColor || '#D96B43',
              }}
            >
              <div
                className="font-mono-meta"
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: draft.accentColor || '#D96B43',
                }}
              >
                THEME HARMONY PREVIEW
              </div>
              <div
                className="font-display"
                style={{ fontSize: '26px', margin: '6px 0 10px 0' }}
              >
                {draft.heroTitleLine1} {draft.heroTitleLine2}
              </div>
              <div
                style={{
                  backgroundColor: draft.secondaryBg,
                  color: draft.primaryBg,
                  padding: '14px',
                  borderRadius: '14px',
                  border: `2px solid ${draft.accentColor || '#D96B43'}`,
                }}
              >
                <div
                  className="font-mono-meta"
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    color: draft.accentSecondary || '#8E3B46',
                  }}
                >
                  SECONDARY SURFACE + ACCENT 2
                </div>
                <p style={{ fontSize: '13px', margin: '6px 0 10px 0' }}>
                  Previewing primary background, secondary text card, and both
                  accents together before publishing.
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <span
                    className="vm-pill-tag"
                    style={{
                      backgroundColor: draft.accentColor || '#D96B43',
                      borderColor: draft.accentColor || '#D96B43',
                      color: draft.secondaryBg,
                    }}
                  >
                    PRIMARY ACCENT
                  </span>
                  <span
                    className="vm-pill-tag"
                    style={{
                      borderColor: draft.accentSecondary || '#8E3B46',
                      color: draft.accentSecondary || '#8E3B46',
                    }}
                  >
                    SECONDARY ACCENT
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Keyword Relevancy Search Bar */}
      <div className="vm-search-row">
        <div className="vm-search-input-wrap">
          <Search size={16} className="vm-search-icon" aria-hidden="true" />
          <input
            id="customizer-search"
            type="search"
            className="vm-search-input"
            aria-label="Search frontend elements and aesthetics"
            placeholder="Search elements by keyword (e.g. hero title, maroon color, marquee, footer button, fonts, links)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        {searchQuery && (
          <button
            type="button"
            className="vm-btn-pill-dark vm-btn-pill-outline-dark"
            onClick={() => setSearchQuery('')}
          >
            <X size={13} style={{ marginRight: '6px' }} />
            CLEAR
          </button>
        )}
      </div>

      {/* Quick search term pills when search is empty */}
      {!searchQuery && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '16px',
          }}
        >
          <span className="font-mono-meta" style={{ fontSize: '11px' }}>
            TRY SEARCHING:
          </span>
          {QUICK_SEARCH_TERMS.map((term) => (
            <button
              key={term}
              type="button"
              className="vm-filter-pill"
              onClick={() => setSearchQuery(term)}
            >
              {term}
            </button>
          ))}
        </div>
      )}

      {/* Category Filter Pills */}
      <div
        className="vm-filter-pills"
        role="group"
        aria-label="Filter customizable sections"
      >
        {CUSTOMIZER_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className="vm-filter-pill"
            aria-pressed={activeCategory === cat.id}
            onClick={() => setActiveCategory(cat.id)}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Palette Presets */}
      {showPresets && (
        <div className="vm-preset-row">
          <span className="font-mono-meta" style={{ fontSize: '11px', fontWeight: 700 }}>
            PALETTE PRESETS:
          </span>
          {PALETTE_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              className="vm-filter-pill"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}
              aria-pressed={
                draft.primaryBg.toUpperCase() === preset.primaryBg &&
                draft.secondaryBg.toUpperCase() === preset.secondaryBg &&
                (draft.accentColor || '').toUpperCase() === preset.accentColor
              }
              onClick={() =>
                onChangeDraft({
                  ...draft,
                  primaryBg: preset.primaryBg,
                  secondaryBg: preset.secondaryBg,
                  accentColor: preset.accentColor,
                  accentSecondary: preset.accentSecondary,
                  heroHaloColor: preset.accentColor,
                  bottomBarColor: preset.accentColor,
                })
              }
            >
              <span
                aria-hidden="true"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}
              >
                {preset.swatches.map((hex) => (
                  <span
                    key={hex}
                    style={{
                      width: '10px',
                      height: '10px',
                      backgroundColor: hex,
                      border: '1px solid currentColor',
                      display: 'inline-block',
                    }}
                  />
                ))}
              </span>
              <span>{preset.name}</span>
            </button>
          ))}

          {(() => {
            const activeMulti = PALETTE_PRESETS.find(
              (p) =>
                p.swatches.length > 2 &&
                p.primaryBg === draft.primaryBg.toUpperCase() &&
                p.secondaryBg === draft.secondaryBg.toUpperCase()
            );
            if (!activeMulti) return null;
            return (
              <div
                style={{
                  width: '100%',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: '8px',
                  marginTop: '6px',
                }}
              >
                <span className="font-mono-meta" style={{ fontSize: '10px', opacity: 0.8 }}>
                  {activeMulti.name} SWATCHES (CLICK TO APPLY AS PRIMARY / ALT-CLICK FOR SECONDARY):
                </span>
                {activeMulti.swatches.map((hex) => (
                  <div
                    key={hex}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      border: '1px solid var(--maroon)',
                      padding: '2px 6px',
                      fontSize: '10px',
                    }}
                  >
                    <span
                      style={{
                        width: '10px',
                        height: '10px',
                        backgroundColor: hex,
                        border: '1px solid var(--maroon)',
                        display: 'inline-block',
                      }}
                    />
                    <span className="font-mono-meta">{hex}</span>
                    <button
                      type="button"
                      className="vm-filter-pill"
                      style={{ padding: '1px 5px', fontSize: '9px' }}
                      onClick={() => updateField('primaryBg', hex)}
                    >
                      1°
                    </button>
                    <button
                      type="button"
                      className="vm-filter-pill"
                      style={{ padding: '1px 5px', fontSize: '9px' }}
                      onClick={() => updateField('secondaryBg', hex)}
                    >
                      2°
                    </button>
                    <button
                      type="button"
                      className="vm-filter-pill"
                      style={{ padding: '1px 5px', fontSize: '9px' }}
                      onClick={() => updateField('accentColor', hex)}
                    >
                      3°
                    </button>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      <div
        className={`vm-customizer-split ${
          previewPortfolioData && previewOpen ? '' : 'is-preview-hidden'
        }`}
      >
        <div>
          <div
            className="font-mono-meta"
            style={{ fontSize: '11px', marginBottom: '14px', opacity: 0.8 }}
          >
            SHOWING {rankedFields.length} ELEMENT
            {rankedFields.length === 1 ? '' : 'S'}
            {searchQuery.trim()
              ? ` RANKED BY RELEVANCY FOR "${searchQuery.trim().toUpperCase()}"`
              : ''}
          </div>

          {rankedFields.length === 0 ? (
        <div
          style={{
            border: '2px solid var(--maroon)',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <p className="font-mono-meta" style={{ margin: '0 0 12px 0' }}>
            NO MATCHING FRONTEND ELEMENTS FOUND FOR &ldquo;{searchQuery}&rdquo;.
          </p>
          <button
            type="button"
            className="vm-btn-pill-dark"
            onClick={() => {
              setSearchQuery('');
              setActiveCategory('all');
            }}
          >
            SHOW ALL CUSTOMIZABLE ELEMENTS
          </button>
        </div>
      ) : (
        <div className="vm-customizer-fields-grid">
          {rankedFields.map(({ field, matchBadge }) => {
            const val = draft[field.key];
            const defaultVal = DEFAULT_CUSTOMIZATION[field.key];
            const isModified = String(val) !== String(defaultVal);
            const inputId = `custom-${field.key}`;

            return (
              <div key={field.key} className="vm-customizer-card">
                <div>
                  <div className="vm-customizer-card-head">
                    <label htmlFor={inputId} className="vm-field-label">
                      {field.label}
                    </label>
                    {matchBadge && (
                      <span className="vm-relevancy-badge">{matchBadge}</span>
                    )}
                  </div>
                  <p
                    style={{
                      fontSize: '13px',
                      margin: '0 0 10px 0',
                      opacity: 0.85,
                    }}
                  >
                    {field.description}
                  </p>
                </div>

                <div>
                  {field.type === 'color' && (() => {
                    const isContrastField =
                      field.key === 'navPillBgColor' ||
                      field.key === 'navPillTextColor' ||
                      field.key === 'navPillActiveBgColor' ||
                      field.key === 'navPillActiveTextColor' ||
                      field.key === 'ctaButtonBgColor' ||
                      field.key === 'ctaButtonTextColor';
                    const effectiveHex = isContrastField
                      ? getEffectiveColorHex(field.key as ColorSlotKey)
                      : String(val || '#D96B43');
                    const contrastPairRatio =
                      field.key === 'navPillBgColor' || field.key === 'navPillTextColor'
                        ? getHexContrastRatio(
                            resolvedContrast.navPillBg,
                            resolvedContrast.navPillText
                          )
                        : field.key === 'navPillActiveBgColor' || field.key === 'navPillActiveTextColor'
                          ? getHexContrastRatio(
                              resolvedContrast.navActiveBg,
                              resolvedContrast.navActiveText
                            )
                          : field.key === 'ctaButtonBgColor' || field.key === 'ctaButtonTextColor'
                            ? getHexContrastRatio(
                                resolvedContrast.ctaBtnBg,
                                resolvedContrast.ctaBtnText
                              )
                            : null;
                    return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div className="vm-color-pair">
                        <input
                          type="color"
                          aria-label={`${field.label} color picker`}
                          className="vm-color-picker"
                          value={/^#[0-9A-Fa-f]{6}$/.test(effectiveHex) ? effectiveHex : '#D96B43'}
                          onChange={(e) =>
                            updateField(
                              field.key,
                              e.target.value.toUpperCase() as SiteCustomization[typeof field.key]
                            )
                          }
                        />
                        <input
                          id={inputId}
                          type="text"
                          placeholder={isContrastField ? 'AUTO CONTRAST' : '#380B12'}
                          pattern="^$|^#[0-9A-Fa-f]{6}$"
                          className="vm-input-light"
                          value={String(val)}
                          onChange={(e) =>
                            updateField(
                              field.key,
                              e.target.value as SiteCustomization[typeof field.key]
                            )
                          }
                        />
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="vm-filter-pill"
                          onClick={() =>
                            setActiveWheelSlot(field.key as ColorSlotKey)
                          }
                        >
                          OPEN COLOR WHEEL
                        </button>
                        {(field.key === 'heroHaloColor' ||
                          field.key === 'bottomBarColor') && (
                          <button
                            type="button"
                            className="vm-filter-pill"
                            onClick={() =>
                              updateField(
                                field.key,
                                (draft.accentColor || '#D96B43') as SiteCustomization[typeof field.key]
                              )
                            }
                          >
                            MATCH THEME ACCENT
                          </button>
                        )}
                        {isContrastField && (
                          <button
                            type="button"
                            className="vm-filter-pill"
                            onClick={() =>
                              updateField(
                                field.key,
                                '' as SiteCustomization[typeof field.key]
                              )
                            }
                          >
                            AUTO CONTRAST
                          </button>
                        )}
                        {contrastPairRatio !== null && (
                          <span
                            className="font-mono-meta"
                            style={{
                              fontSize: '11px',
                              padding: '4px 8px',
                              border: '1px solid currentColor',
                              opacity: 0.9,
                            }}
                          >
                            {contrastPairRatio >= 4.5
                              ? `CONTRAST ${contrastPairRatio.toFixed(1)}:1 · PASS`
                              : `LOW CONTRAST ${contrastPairRatio.toFixed(1)}:1`}
                          </span>
                        )}
                      </div>
                    </div>
                    );
                  })()}

                  {field.type === 'select' && (
                    <select
                      id={inputId}
                      className="vm-input-light"
                      value={String(val)}
                      onChange={(e) =>
                        updateField(
                          field.key,
                          e.target.value as SiteCustomization[typeof field.key]
                        )
                      }
                    >
                      {field.options?.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}

                  {field.type === 'number' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {(field.key === 'heroPortraitScale' ||
                        field.key === 'heroHaloIntensity' ||
                        field.key === 'bottomBarHeightPx') && (
                        <input
                          type="range"
                          aria-label={`${field.label} slider`}
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={Number(val)}
                          onChange={(e) =>
                            updateField(
                              field.key,
                              Number(e.target.value) as SiteCustomization[typeof field.key]
                            )
                          }
                          style={{ flex: '1 1 auto' }}
                        />
                      )}
                      <input
                        id={inputId}
                        type="number"
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        className="vm-input-light"
                        style={
                          field.key === 'heroPortraitScale' ||
                          field.key === 'heroHaloIntensity' ||
                          field.key === 'bottomBarHeightPx'
                            ? { width: '92px', flexShrink: 0 }
                            : undefined
                        }
                        value={Number(val)}
                        onChange={(e) =>
                          updateField(
                            field.key,
                            Number(e.target.value) as SiteCustomization[typeof field.key]
                          )
                        }
                      />
                    </div>
                  )}

                  {field.type === 'textarea' && (
                    <textarea
                      id={inputId}
                      rows={3}
                      className="vm-input-light"
                      placeholder={field.placeholder}
                      value={String(val)}
                      onChange={(e) =>
                        updateField(
                          field.key,
                          e.target.value as SiteCustomization[typeof field.key]
                        )
                      }
                    />
                  )}

                  {(field.type === 'text' || field.type === 'url') && (
                    <>
                      <input
                        id={inputId}
                        type={field.type}
                        className="vm-input-light"
                        placeholder={field.placeholder}
                        value={String(val)}
                        onChange={(e) =>
                          updateField(
                            field.key,
                            e.target.value as SiteCustomization[typeof field.key]
                          )
                        }
                      />
                      {ASSET_FIELD_META[field.key] && onUploadSiteAsset && (
                        <div style={{ marginTop: '10px', width: '100%' }}>
                          <ClipboardFileZone
                            accept={ASSET_FIELD_META[field.key]!.accept}
                            disabled={uploadingAssetKind !== null}
                            buttonClassName="vm-filter-pill"
                            onFiles={async (files) => {
                              const file = files[0];
                              if (!file) return;
                              const meta = ASSET_FIELD_META[field.key]!;
                              setUploadingAssetKind(meta.kind);
                              try {
                                const uploadedUrl = await onUploadSiteAsset(meta.kind, file);
                                if (uploadedUrl) {
                                  updateField(
                                    field.key,
                                    uploadedUrl as SiteCustomization[typeof field.key]
                                  );
                                }
                              } finally {
                                setUploadingAssetKind(null);
                              }
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: '8px',
                                alignItems: 'center',
                              }}
                            >
                              <label
                                htmlFor={`${inputId}-upload`}
                                className="vm-filter-pill"
                                style={{ cursor: 'pointer' }}
                              >
                                {uploadingAssetKind === ASSET_FIELD_META[field.key]!.kind
                                  ? 'UPLOADING…'
                                  : ASSET_FIELD_META[field.key]!.buttonLabel}
                                <input
                                  id={`${inputId}-upload`}
                                  type="file"
                                  accept={ASSET_FIELD_META[field.key]!.accept}
                                  style={{ display: 'none' }}
                                  disabled={uploadingAssetKind !== null}
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    const meta = ASSET_FIELD_META[field.key]!;
                                    setUploadingAssetKind(meta.kind);
                                    try {
                                      const uploadedUrl = await onUploadSiteAsset(
                                        meta.kind,
                                        file
                                      );
                                      if (uploadedUrl) {
                                        updateField(
                                          field.key,
                                          uploadedUrl as SiteCustomization[typeof field.key]
                                        );
                                      }
                                    } finally {
                                      setUploadingAssetKind(null);
                                    }
                                  }}
                                />
                              </label>
                              {String(val) && (
                                <a
                                  href={String(val)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="vm-filter-pill"
                                >
                                  OPEN FILE ↗
                                </a>
                              )}
                            </div>
                          </ClipboardFileZone>
                        </div>
                      )}
                      {field.key === 'heroPortraitUrl' && Boolean(draft.heroPortraitUrl) && (
                        <div
                          style={{
                            marginTop: '14px',
                            padding: '12px',
                            border: '1px solid rgba(56, 11, 18, 0.2)',
                            borderRadius: '10px',
                            background: 'rgba(255,255,255,0.65)',
                            display: 'flex',
                            gap: '14px',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                          }}
                        >
                          <div
                            style={{
                              width: 72,
                              height: 72,
                              borderRadius: '9999px',
                              border: '2px solid #380B12',
                              background: '#380B12',
                              overflow: 'hidden',
                              position: 'relative',
                              flexShrink: 0,
                            }}
                            title="Top-right scrolled profile circle preview"
                          >
                            <img
                              src={draft.heroPortraitUrl}
                              alt="Docked profile circle preview"
                              style={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                objectPosition: 'top center',
                                transformOrigin: 'center top',
                                transform: `translate(${draft.dockedPortraitOffsetX ?? 0}%, ${draft.dockedPortraitOffsetY ?? 12}%) scale(${draft.dockedPortraitScale ?? 1.45})`,
                              }}
                            />
                          </div>
                          <div style={{ flex: '1 1 220px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span className="font-mono-meta" style={{ fontSize: '10px', fontWeight: 700 }}>
                                TOP-RIGHT PROFILE CIRCLE CROP
                              </span>
                              <button
                                type="button"
                                className="vm-filter-pill"
                                style={{ padding: '2px 8px', fontSize: '10px' }}
                                onClick={() => {
                                  updateField('dockedPortraitOffsetX', 0);
                                  updateField('dockedPortraitOffsetY', 12);
                                  updateField('dockedPortraitScale', 1.45);
                                }}
                              >
                                RESET
                              </button>
                            </div>
                            <label style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ width: 46 }}>X ({draft.dockedPortraitOffsetX ?? 0}%)</span>
                              <input
                                type="range"
                                min={-60}
                                max={60}
                                step={1}
                                value={draft.dockedPortraitOffsetX ?? 0}
                                onChange={(e) => updateField('dockedPortraitOffsetX', Number(e.target.value))}
                                style={{ flex: 1 }}
                              />
                            </label>
                            <label style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ width: 46 }}>Y ({draft.dockedPortraitOffsetY ?? 12}%)</span>
                              <input
                                type="range"
                                min={-60}
                                max={60}
                                step={1}
                                value={draft.dockedPortraitOffsetY ?? 12}
                                onChange={(e) => updateField('dockedPortraitOffsetY', Number(e.target.value))}
                                style={{ flex: 1 }}
                              />
                            </label>
                            <label style={{ fontSize: '11px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ width: 46 }}>Zoom ({(draft.dockedPortraitScale ?? 1.45).toFixed(2)}×)</span>
                              <input
                                type="range"
                                min={0.6}
                                max={2.8}
                                step={0.05}
                                value={draft.dockedPortraitScale ?? 1.45}
                                onChange={(e) => updateField('dockedPortraitScale', Number(e.target.value))}
                                style={{ flex: 1 }}
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {field.type === 'boolean' && (
                    <button
                      id={inputId}
                      type="button"
                      className="vm-filter-pill"
                      aria-pressed={Boolean(val)}
                      onClick={() =>
                        updateField(
                          field.key,
                          (!Boolean(val)) as SiteCustomization[typeof field.key]
                        )
                      }
                    >
                      {Boolean(val) ? 'ENABLED // VISIBLE' : 'DISABLED // HIDDEN'}
                    </button>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '8px',
                    }}
                  >
                    <span
                      className="font-mono-meta"
                      style={{ fontSize: '10px', opacity: 0.65 }}
                    >
                      {field.category.replace('_', ' ')} // {field.key}
                    </span>
                    {isModified && (
                      <button
                        type="button"
                        className="vm-filter-pill"
                        style={{ padding: '2px 8px', fontSize: '10px' }}
                        onClick={() => updateField(field.key, defaultVal)}
                      >
                        RESET FIELD
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </div>

        {previewPortfolioData && previewOpen && (
          <div className="vm-customizer-preview-sticky">
            <AdminLivePreviewFrame
              title="V1 // 1:1 LIVE SITE PREVIEW"
              viewport={previewViewport}
              onViewportChange={setPreviewViewport}
              expanded={previewExpanded}
              onToggleExpand={() => setPreviewExpanded((prev) => !prev)}
              scrollable
              cssVars={getV1CustomizationCssVars(
                draft,
                previewViewport === 'mobile' ? 390 : 1440
              )}
            >
              {(virtualSize) => (
                <div
                  data-preview-viewport={previewViewport}
                  style={{
                    minHeight: `${virtualSize.height}px`,
                    position: 'relative',
                  }}
                >
                  <NavBar
                    currentPath="/"
                    onNavigate={() => {}}
                    customization={draft}
                  />
                  <PortfolioSections
                    data={{ ...previewPortfolioData, customization: draft }}
                    onNavigate={() => {}}
                    disableScrollGenie
                  />
                </div>
              )}
            </AdminLivePreviewFrame>
          </div>
        )}
      </div>

      <AdminFloatingSaveBar
        saving={saving}
        dirty={isDirty}
        previewOpen={previewPortfolioData ? previewOpen : undefined}
        onTogglePreview={
          previewPortfolioData ? () => setPreviewOpen((prev) => !prev) : undefined
        }
        onSave={onSave}
        onReset={onResetAll}
        saveLabel="Save Changes"
      />
    </section>
  );
};
