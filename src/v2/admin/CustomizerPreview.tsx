import type { CustomizerCatalogEntry, SiteCustomizationConfig } from '../shared/customization';

export function CustomizerPreview({
  entry,
  draft,
}: {
  entry: CustomizerCatalogEntry;
  draft: SiteCustomizationConfig;
}) {
  const { colors, typography, layout, assets } = draft;

  switch (entry.previewKind) {
    case 'preset':
      return (
        <div
          className="cust-preview-box"
          style={{ background: colors.bgColor, borderColor: colors.borderColor }}
        >
          <div
            className="cust-mini-sheet"
            style={{ background: colors.surfaceColor, color: colors.inkColor }}
          >
            <span style={{ fontWeight: 600, fontSize: '0.72rem' }}>Aa</span>
            <span
              className="cust-mini-dot"
              style={{ background: colors.accentColor }}
            />
            <span
              className="cust-mini-dot"
              style={{ background: colors.ballPrimaryColor }}
            />
            <span
              className="cust-mini-dot"
              style={{ background: colors.ballSecondaryColor }}
            />
          </div>
        </div>
      );

    case 'color-bg':
    case 'color-surface':
    case 'color-ink':
      return (
        <div
          className="cust-preview-box"
          style={{ background: colors.bgColor, borderColor: colors.borderColor }}
        >
          <div
            className="cust-mini-sheet"
            style={{
              background: colors.surfaceColor,
              color: colors.inkColor,
              borderColor: colors.borderColor,
            }}
          >
            <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>Sheet</span>
            <span style={{ fontSize: '0.62rem', color: colors.mutedInkColor }}>
              Label
            </span>
          </div>
        </div>
      );

    case 'color-accent':
      return (
        <div
          className="cust-preview-box"
          style={{ background: colors.accentColor, color: '#000000' }}
        >
          <span style={{ fontSize: '0.72rem', fontWeight: 600 }}>Manifesto</span>
        </div>
      );

    case 'color-orange':
      return (
        <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
          <span style={{ fontWeight: 600, fontSize: '0.72rem', color: '#000' }}>Lab</span>
          <span
            className="cust-mini-dot"
            style={{ width: 22, height: 22, background: colors.ballPrimaryColor }}
          />
        </div>
      );

    case 'color-blue':
      return (
        <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
          <span
            style={{
              width: 18,
              height: 18,
              display: 'inline-block',
              background: colors.ballSecondaryColor,
            }}
          />
          <span className="mono" style={{ fontSize: '0.65rem' }}>Academics</span>
        </div>
      );

    case 'color-red':
      return (
        <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
          <span
            style={{
              fontWeight: 700,
              fontSize: '0.88rem',
              color: colors.ballAccentColor,
            }}
          >
            Resume
          </span>
        </div>
      );

    case 'turntable-arc': {
      const tilt = Math.min(38, Math.max(12, layout.turntableAngleDeg * 0.72));
      const zoomScale = layout.enablePhysicsBalls ? layout.turnZoomRatio : 1;
      return (
        <div
          className="cust-preview-box"
          style={{ background: colors.bgColor, overflow: 'hidden' }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
            <div
              className="cust-arc-card"
              style={{
                background: colors.surfaceColor,
                transform: `translateY(6px) rotate(-${tilt}deg) scale(${zoomScale})`,
                opacity: 0.75,
              }}
            />
            <div
              className="cust-arc-card"
              style={{
                background: colors.surfaceColor,
                borderColor: colors.inkColor,
                transform: layout.magneticSnap ? 'scale(1.06)' : 'scale(1)',
              }}
            />
            <div
              className="cust-arc-card"
              style={{
                background: colors.surfaceColor,
                transform: `translateY(6px) rotate(${tilt}deg) scale(${zoomScale})`,
                opacity: 0.75,
              }}
            />
          </div>
        </div>
      );
    }

    case 'turntable-size': {
      const ratio = (layout.cardWidth || 1200) / (layout.cardHeight || 720);
      const w = Math.round(Math.min(54, Math.max(30, 32 * ratio)));
      return (
        <div className="cust-preview-box" style={{ background: colors.bgColor }}>
          <div
            style={{
              width: w,
              height: 30,
              background: colors.surfaceColor,
              border: `1px solid ${colors.inkColor}`,
            }}
          />
        </div>
      );
    }

    case 'turntable-order':
      return (
        <div className="cust-preview-box" style={{ background: colors.bgColor }}>
          <span className="mono" style={{ fontSize: '0.66rem' }}>
            {layout.slideOrder.slice(0, 3).join(' → ')} …
          </span>
        </div>
      );

    case 'spheres': {
      const enabled = layout.enableBackgroundSpheres ?? true;
      const seed = layout.spheresSeed ?? 2026;
      const op = layout.spheresOpacity ?? 0.78;
      const palette = [
        colors.inkColor,
        colors.ballPrimaryColor,
        colors.ballSecondaryColor,
        colors.ballAccentColor,
      ];
      return (
        <div
          className="cust-preview-box"
          style={{ background: colors.bgColor, position: 'relative', overflow: 'hidden' }}
        >
          {enabled ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, opacity: op }}>
              {Array.from({ length: Math.min(5, Math.max(3, Math.round((layout.spheresCount ?? 11) / 3))) }).map(
                (_, idx) => {
                  const sz = 10 + ((seed + idx * 7) % 14);
                  return (
                    <span
                      key={idx}
                      className="cust-mini-dot"
                      style={{
                        width: sz,
                        height: sz,
                        background: palette[(seed + idx) % palette.length],
                      }}
                    />
                  );
                }
              )}
            </div>
          ) : (
            <span className="mono" style={{ fontSize: '0.64rem', color: 'var(--gray11)' }}>
              OFF
            </span>
          )}
        </div>
      );
    }

    case 'spheres-mode': {
      const mode = layout.spheresPhysicsMode ?? 'magnet';
      return (
        <div
          className="cust-preview-box"
          style={{
            background: colors.bgColor,
            flexDirection: 'column',
            gap: 2,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span
              className="cust-mini-dot"
              style={{
                width: 10,
                height: 10,
                background: colors.ballPrimaryColor,
                transform: mode === 'pogo' ? 'translateY(-4px)' : undefined,
              }}
            />
            <span
              className="cust-mini-dot"
              style={{
                width: 12,
                height: 12,
                background: colors.ballSecondaryColor,
                transform: mode === 'ballpit' ? 'translateY(6px)' : undefined,
              }}
            />
            <span
              className="cust-mini-dot"
              style={{
                width: 9,
                height: 9,
                background: colors.ballAccentColor,
                transform: mode === 'pogo' ? 'translateY(4px)' : undefined,
              }}
            />
          </div>
          <span className="mono" style={{ fontSize: '0.58rem', color: colors.inkColor }}>
            {mode.toUpperCase()}
          </span>
        </div>
      );
    }

    case 'tub-3d': {
      const sides = Math.max(4, Math.min(16, layout.tubSides ?? 8));
      const tubFill = colors.tubColor || '#0e2249';
      const customLogo = assets.tubLogoUrl;
      const pts: string[] = [];
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
        const px = 48 + Math.cos(a) * 20;
        const py = 27 + Math.sin(a) * 11;
        pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      }
      const tubFontMap: Record<string, string> = {
        'sf-rounded':
          'ui-rounded, "SF Pro Rounded", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
        'plus-jakarta': "'Plus Jakarta Sans', sans-serif",
        'instrument-serif': "'Instrument Serif', Georgia, serif",
        'space-mono': "'Space Mono', monospace",
        'jetbrains-mono': "'JetBrains Mono', monospace",
      };
      const emblemText = (draft.copy.tubLogoText || 'GK.').trim() || 'GK.';
      const emblemFamily =
        tubFontMap[typography.tubLogoFont ?? 'sf-rounded'] ?? tubFontMap['sf-rounded'];
      return (
        <div
          className="cust-preview-box"
          style={{ background: '#0e0e11', padding: 0, position: 'relative' }}
        >
          <svg width="96" height="54" viewBox="0 0 96 54" aria-hidden="true">
            <polygon
              points={pts.join(' ')}
              fill={tubFill}
            />
            {!customLogo && (
              <text
                x="48"
                y="31"
                textAnchor="middle"
                fill="#f3f2eb"
                fontSize={emblemText.length > 4 ? '8' : '11'}
                fontWeight="700"
                fontFamily={emblemFamily}
              >
                {emblemText}
              </text>
            )}
          </svg>
          {customLogo && (
            <img
              src={customLogo}
              alt="Custom tub logo"
              style={{
                position: 'absolute',
                width: 26,
                height: 20,
                objectFit: 'contain',
              }}
            />
          )}
        </div>
      );
    }

    case 'font-display':
      return (
        <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
          <span
            style={{
              fontFamily:
                typography.displayFont === 'instrument-serif'
                  ? "'Instrument Serif', Georgia, serif"
                  : typography.displayFont === 'space-mono'
                  ? "'Space Mono', monospace"
                  : typography.displayFont === 'jetbrains-mono'
                  ? "'JetBrains Mono', monospace"
                  : "'Plus Jakarta Sans', sans-serif",
              fontSize: '1.15rem',
            }}
          >
            Aa Bb 2026
          </span>
        </div>
      );

    case 'font-mono':
      return (
        <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
          <span
            style={{
              fontFamily:
                typography.monoFont === 'space-mono'
                  ? "'Space Mono', monospace"
                  : "'JetBrains Mono', monospace",
              fontSize: '0.74rem',
            }}
          >
            01 // INDEX
          </span>
        </div>
      );

    case 'font-scale':
      return (
        <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
          <span
            style={{
              fontSize: `${Math.min(1.45, Math.max(0.8, typography.heroScaleRem * 0.21))}rem`,
              fontWeight: 500,
              letterSpacing: '-0.03em',
            }}
          >
            Bio Scale
          </span>
        </div>
      );

    case 'minimap':
      return (
        <div className="cust-preview-box" style={{ background: colors.bgColor }}>
          {layout.showAvailabilityBadge ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              {Array.from({ length: Math.min(12, layout.physicsBallCount) }).map((_, i) => (
                <span
                  key={i}
                  style={{
                    width: 1,
                    height: i === 2 ? 14 : 9,
                    background: i === 2 ? colors.inkColor : '#8f8f8f',
                  }}
                />
              ))}
            </div>
          ) : (
            <span className="mono" style={{ fontSize: '0.65rem' }}>HIDDEN</span>
          )}
        </div>
      );

    case 'crosshair':
      return (
        <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
          <span style={{ fontSize: '1.1rem', opacity: layout.showGridCrosshairs ? 1 : 0.25 }}>
            +
          </span>
        </div>
      );

    case 'circle':
      return (
        <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
          <span
            className="cust-mini-dot"
            style={{
              width: 26,
              height: 26,
              background: colors.accentColor,
              opacity: layout.showPortrait ? 1 : 0.2,
            }}
          />
        </div>
      );

    case 'asset': {
      const url =
        entry.assetKind === 'portrait'
          ? assets.portraitUrl
          : entry.assetKind === 'banner'
          ? assets.bannerUrl
          : entry.assetKind === 'tubLogo'
          ? assets.tubLogoUrl
          : entry.assetKind === 'backgroundWallpaper'
          ? assets.backgroundWallpaperUrl
          : assets.resumePdfUrl;
      if (!url) {
        return (
          <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
            <span className="mono" style={{ fontSize: '0.64rem', color: 'var(--gray11)' }}>
              NO FILE
            </span>
          </div>
        );
      }
      if (entry.assetKind === 'resumePdf') {
        return (
          <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
            <span className="mono" style={{ fontSize: '0.68rem' }}>PDF READY</span>
          </div>
        );
      }
      if (entry.assetKind === 'portrait') {
        return (
          <div className="cust-preview-box" style={{ background: colors.surfaceColor, padding: 4 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 9999,
                background: colors.accentColor,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'center',
              }}
            >
              <img
                src={url}
                alt="Hero sticker preview"
                style={{ width: '92%', height: '92%', objectFit: 'contain' }}
              />
            </div>
          </div>
        );
      }
      return (
        <div className="cust-preview-box" style={{ padding: 2 }}>
          <img
            src={url}
            alt="Asset preview"
            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 6 }}
          />
        </div>
      );
    }

    default:
      return (
        <div className="cust-preview-box" style={{ background: colors.surfaceColor }}>
          <span className="mono" style={{ fontSize: '0.64rem', color: 'var(--gray11)' }}>
            LIVE COPY
          </span>
        </div>
      );
  }
}
