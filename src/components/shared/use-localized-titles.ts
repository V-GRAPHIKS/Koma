'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import type { Locale } from '@/lib/i18n/types';
import {
  getTitleKey,
  hasTitleIn,
  MAX_TITLES,
  type TitleRef,
} from '@/lib/media/titles';
import type { UnifiedMediaItem, UserEntryDTO } from '@/types/media';

type Titled = TitleRef & Pick<UnifiedMediaItem, 'title' | 'titles'>;
/** By language and title key. Null when there is no translation. */
type FoundTitles = ReadonlyMap<string, string | null>;

const NOTHING: FoundTitles = new Map();
let found = NOTHING;
const asked = new Set<string>();
const waiting: Record<Locale, Set<string>> = { pt: new Set(), en: new Set() };
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

const getStoreKey = (locale: Locale, key: string) => `${locale}:${key}`;

async function load(locale: Locale, keys: string[]): Promise<void> {
  try {
    const response = await fetch(
      `/api/media/titles?lang=${locale}&ids=${keys.join(',')}`,
    );
    if (!response.ok) {
      throw new Error(`Titles failed with HTTP ${response.status}.`);
    }
    const { titles } = (await response.json()) as {
      titles: Record<string, string>;
    };
    const next = new Map(found);
    for (const key of keys) {
      next.set(getStoreKey(locale, key), titles[key] ?? null);
    }
    found = next;
    listeners.forEach((notify) => notify());
  } catch {
    // The titles stay as they are, and the next list to show asks again.
    keys.forEach((key) => asked.delete(getStoreKey(locale, key)));
  }
}

/** One request for all the lists that show at the same time. */
function ask(items: readonly Titled[], locale: Locale): void {
  for (const item of items) {
    const key = getTitleKey(item);
    const storeKey = getStoreKey(locale, key);
    if (
      !item.titles?.[locale] &&
      hasTitleIn(item, locale) &&
      !asked.has(storeKey)
    ) {
      asked.add(storeKey);
      waiting[locale].add(key);
    }
  }
  if (waiting[locale].size === 0) {
    return;
  }
  timer ??= setTimeout(() => {
    timer = null;
    for (const language of ['pt', 'en'] as const) {
      const keys = [...waiting[language]].sort();
      waiting[language].clear();
      for (let start = 0; start < keys.length; start += MAX_TITLES) {
        void load(language, keys.slice(start, start + MAX_TITLES));
      }
    }
  }, 30);
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

/**
 * The same items with the title in the language of the site, when there is
 * one. `items` must keep its identity between renders.
 */
export function useLocalizedTitles<T extends Titled>(items: readonly T[]): T[] {
  const { locale } = useI18n();
  const titles = useSyncExternalStore(
    subscribe,
    () => found,
    () => NOTHING,
  );

  useEffect(() => {
    ask(items, locale);
  }, [items, locale]);

  return useMemo(
    () =>
      items.map((item) => {
        const title =
          item.titles?.[locale] ??
          titles.get(getStoreKey(locale, getTitleKey(item)));
        return title && title !== item.title ? { ...item, title } : item;
      }),
    [items, locale, titles],
  );
}

export function useLocalizedTitle<T extends Titled>(item: T): T {
  const items = useMemo(() => [item], [item]);
  return useLocalizedTitles(items)[0];
}

export function useLocalizedEntries(
  entries: readonly UserEntryDTO[],
): UserEntryDTO[] {
  const media = useMemo(() => entries.map((entry) => entry.media), [entries]);
  const localized = useLocalizedTitles(media);
  return useMemo(
    () =>
      entries.map((entry, index) =>
        localized[index] === entry.media
          ? entry
          : { ...entry, media: localized[index] },
      ),
    [entries, localized],
  );
}
