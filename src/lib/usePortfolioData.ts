import { useEffect, useState } from 'react';
import type { PortfolioCustomizationLite, PortfolioDataResponse } from './types';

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
        const resolvedCustom: PortfolioCustomizationLite =
          payload.customizationV2 ?? payload.customization ?? {};
        setData({
          ...payload,
          customization: resolvedCustom,
        });
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load portfolio');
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
    customization: data?.customization ?? {},
  };
}
