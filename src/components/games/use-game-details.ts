'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import type { GameDetails, GameSource } from '@/types/games';

/** `details` stays null while loading and when the catalogue fails. */
export function useGameDetails(id: string, source: GameSource) {
  const { locale } = useI18n();
  const url = `/api/games/${encodeURIComponent(id)}?lang=${locale}&source=${source}`;
  const [outcome, setOutcome] = useState<{
    url: string;
    details: GameDetails | null;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Game details failed with HTTP ${response.status}.`);
        }
        const details = (await response.json()) as GameDetails;
        setOutcome({ url, details });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setOutcome({ url, details: null });
        }
      });
    return () => controller.abort();
  }, [url]);

  const current = outcome?.url === url ? outcome : null;
  return { details: current?.details ?? null, isLoading: current === null };
}
