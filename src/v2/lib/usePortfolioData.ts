import { useEffect, useState } from 'react';
import { applyCustomizationTokens, DEFAULT_SITE_CUSTOMIZATION } from './customization';
import type { PortfolioDataResponse } from './types';

export function usePortfolioData() {
  const [data, setData] = useState<PortfolioDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/data/portfolio.json')
      .then(async (res) => {
        if (!res.ok) throw new Error('Failed to load portfolio feed');
        return (await res.json()) as PortfolioDataResponse;
      })
      .then((payload) => {
        if (!active) return;
        const resolvedCustom = payload.customizationV2 ?? payload.customization;
        const normalizedPayload: PortfolioDataResponse = {
          ...payload,
          customization: resolvedCustom,
        };
        setData(normalizedPayload);
        applyCustomizationTokens(resolvedCustom);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load portfolio');
        applyCustomizationTokens(DEFAULT_SITE_CUSTOMIZATION);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return {
    data,
    loading,
    error,
    customization: data?.customization ?? DEFAULT_SITE_CUSTOMIZATION,
  };
}
