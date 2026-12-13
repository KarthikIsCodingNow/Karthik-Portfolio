import React, { useEffect } from 'react';
import { PublicPortfolioData } from '../types/portfolio';
import { PortfolioSections } from '../components/PortfolioSections';
import {
  preloadImagesWithProgress,
  reportLoaderProgress,
} from '../components/PortfolioLoaderScreen';

interface HomePageProps {
  data: PublicPortfolioData | null;
  error: string | null;
  onNavigate: (path: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  data,
  error,
  onNavigate,
}) => {
  useEffect(() => {
    if (error) {
      reportLoaderProgress({ pct: 100, ready: true });
      return;
    }
    if (!data) {
      reportLoaderProgress({ pct: 32, label: 'FETCHING PORTFOLIO ARCHIVE' });
      return;
    }
    let alive = true;
    const colors = {
      bg: data.customization.primaryBg,
      ink: data.customization.secondaryBg,
      accent: data.customization.accentColor,
    };
    reportLoaderProgress({ pct: 45, label: 'WARMING MEDIA ASSETS', colors });

    const assetUrls: string[] = [
      data.customization.heroPortraitUrl || '',
      data.customization.heroPortraitHaloUrl || '',
      data.customization.heroBannerUrl || '',
      ...data.projects.map((p) => (p.image_name ? `/media/projects/${p.image_name}` : '')),
      ...data.certificates.map((c) => (c.logo_name ? `/media/logos/${c.logo_name}` : '')),
    ];

    const waitFonts =
      typeof document !== 'undefined' && document.fonts?.ready
        ? document.fonts.ready
        : Promise.resolve();

    void Promise.all([
      waitFonts,
      preloadImagesWithProgress(assetUrls, (loaded, total) => {
        if (!alive) return;
        const pct = 45 + Math.round((loaded / Math.max(1, total)) * 50);
        reportLoaderProgress({ pct, label: 'LOADING CERTIFICATES & PROJECTS' });
      }),
    ]).then(() => {
      if (alive) {
        reportLoaderProgress({ pct: 100, label: 'READY', colors, ready: true });
      }
    });

    return () => {
      alive = false;
    };
  }, [data, error]);

  if (error) {
    return (
      <main className="vm-admin-shell">
        <div className="vm-container">
          <div className="vm-banner">{error}</div>
        </div>
      </main>
    );
  }

  if (!data) return null;

  return <PortfolioSections data={data} onNavigate={onNavigate} />;
};
