import React from 'react';
import { PublicPortfolioData } from '../types/portfolio';
import { PortfolioSections } from '../components/PortfolioSections';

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
  if (error) {
    return (
      <main className="vm-admin-shell">
        <div className="vm-container">
          <div className="vm-banner">{error}</div>
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="vm-admin-shell">
        <div className="vm-container">
          <p className="font-mono-meta">LOADING PORTFOLIO DATA…</p>
        </div>
      </main>
    );
  }

  return <PortfolioSections data={data} onNavigate={onNavigate} />;
};
