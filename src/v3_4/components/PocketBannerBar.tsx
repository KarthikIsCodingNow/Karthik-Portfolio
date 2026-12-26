import React from 'react';
import type { PortfolioDataResponse } from '../../lib/types';
import type { PocketPlateId } from '../settings/pocketSettings';
import {
  resolveBannerMeta,
  type CertFilterKey,
} from '../world/bannerRenderer';
import { POCKET_PLATES } from '../world/pocketWorldData';

export interface PresentationControlsBarProps {
  plateId: PocketPlateId;
  page: number;
  certFilter: CertFilterKey;
  data: PortfolioDataResponse | null;
  visible: boolean;
  onSelectPlate: (id: PocketPlateId) => void;
  onChangePage: (nextPage: number) => void;
  onChangeCertFilter: (nextFilter: CertFilterKey) => void;
  onClose: () => void;
}

/**
 * Accessible lightweight floating dock layered unobtrusively along the bottom edge
 * while the camera focuses on the elevated 3D world-space exhibition banner.
 * Keeps the physical 3D scene completely unobstructed (no fullscreen modal fallback).
 */
export const PresentationControlsBar: React.FC<PresentationControlsBarProps> = ({
  plateId,
  page,
  certFilter,
  data,
  visible,
  onSelectPlate,
  onChangePage,
  onChangeCertFilter,
  onClose,
}) => {
  const meta = resolveBannerMeta(plateId, data, certFilter, page);

  return (
    <div
      className={`v2p-banner-dock${visible ? ' is-visible' : ''}`}
      role="region"
      aria-label="Presentation banner controls"
    >
      <div className="v2p-banner-row">
        {/* Quick section tabs matching the 6 pressure plates */}
        <div className="v2p-banner-group">
          {POCKET_PLATES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPlate(p.id)}
              className={`v2p-section-tab${p.id === plateId ? ' is-active' : ''}`}
            >
              {p.shortcutNum}. {p.shortLabel}
            </button>
          ))}
        </div>

        {/* Dynamic pagination & cert issuer filter */}
        <div className="v2p-banner-group">
          {plateId === 'certifications' &&
            meta.certGroups.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => onChangeCertFilter(g.key)}
                className={`v2p-filter-pill${certFilter === g.key ? ' is-active' : ''}`}
              >
                {g.label} ({g.count})
              </button>
            ))}

          {plateId === 'education' && meta.totalPages > 1 && (
            <>
              <button
                type="button"
                onClick={() => onChangePage(0)}
                className={`v2p-filter-pill${meta.clampedPage === 0 ? ' is-active' : ''}`}
              >
                Overview & Grid
              </button>
              <button
                type="button"
                onClick={() => onChangePage(1)}
                className={`v2p-filter-pill${meta.clampedPage === 1 ? ' is-active' : ''}`}
              >
                Semester CGPA Ledger
              </button>
            </>
          )}

          {meta.totalPages > 1 && (
            <div className="v2p-banner-pager">
              <button
                type="button"
                className="v2p-step-btn"
                style={{ width: '30px', height: '30px', fontSize: '15px' }}
                onClick={() => onChangePage((meta.clampedPage - 1 + meta.totalPages) % meta.totalPages)}
                aria-label="Previous page"
              >
                ‹
              </button>
              <span className="v2p-banner-page-lbl">
                {meta.clampedPage + 1} / {meta.totalPages}
              </span>
              <button
                type="button"
                className="v2p-step-btn"
                style={{ width: '30px', height: '30px', fontSize: '15px' }}
                onClick={() => onChangePage((meta.clampedPage + 1) % meta.totalPages)}
                aria-label="Next page"
              >
                ›
              </button>
            </div>
          )}
        </div>

        {/* Contextual links + Close / Return to Islands */}
        <div className="v2p-banner-group">
          {meta.actions.map((act) => (
            <a
              key={act.label + act.href}
              href={act.href}
              target={act.href.startsWith('mailto:') ? undefined : '_blank'}
              rel="noopener noreferrer"
              className="v2p-action-link"
              style={{ padding: '5px 12px', fontSize: '11.5px' }}
            >
              {act.label}
            </a>
          ))}

          <button
            type="button"
            onClick={onClose}
            className="v2p-banner-close-btn"
          >
            [E / Esc] Return to Islands
          </button>
        </div>
      </div>
    </div>
  );
};
