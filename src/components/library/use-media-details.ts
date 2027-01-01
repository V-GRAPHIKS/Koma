'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import type { MediaDetailsDTO, MediaType } from '@/types/media';

/** `details` stays null while loading and when the catalogue fails. */
export function useMediaDetails(type: MediaType, externalId: string) {
  const { locale } = useI18n();
  const url = `/api/media/details/${type}/${encodeURIComponent(externalId)}?lang=${locale}`;
  const [outcome, setOutcome] = useState<{
    url: string;
    details: MediaDetailsDTO | null;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Details failed with HTTP ${response.status}.`);
        }
        const details = (await response.json()) as MediaDetailsDTO;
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
