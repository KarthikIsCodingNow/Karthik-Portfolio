import React, { useEffect, useState } from 'react';
import { PublicPortfolioData } from '../types/portfolio';
import { PortfolioSections } from '../components/PortfolioSections';
import { PortfolioLoaderScreen } from '../components/PortfolioLoaderScreen';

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
  const [fontsReady, setFontsReady] = useState(false);
  const [loaderDone, setLoaderDone] = useState(false);

  useEffect(() => {
    let alive = true;
    const waitFonts =
      typeof document !== 'undefined' && document.fonts?.ready
        ? document.fonts.ready
        : Promise.resolve();
    void waitFonts.then(() => {
      if (alive) setFontsReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (error) {
    return (
      <main className="vm-admin-shell">
        <div className="vm-container">
          <div className="vm-banner">{error}</div>
        </div>
      </main>
    );
  }

  const ready = Boolean(data) && fontsReady;
  const loaderColors = data?.customization
    ? {
        bg: data.customization.primaryBg,
        ink: data.customization.secondaryBg,
        accent: data.customization.accentColor,
      }
    : undefined;

  return (
    <>
      {!loaderDone && (
        <PortfolioLoaderScreen
          ready={ready}
          colors={loaderColors}
          label="LOADING PORTFOLIO DATA"
          onFadeComplete={() => setLoaderDone(true)}
        />
      )}
      {data && <PortfolioSections data={data} onNavigate={onNavigate} />}
    </>
  );
};
