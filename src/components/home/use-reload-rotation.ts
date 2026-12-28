'use client';

import { useEffect, useRef, useState } from 'react';

/** Items of one set, starting over from the first item when they run out. */
export function pickRotationSet<T>(
  items: readonly T[],
  setIndex: number,
  setSize: number,
): T[] {
  return Array.from(
    { length: Math.min(setSize, items.length) },
    (_, offset) => items[(setIndex * setSize + offset) % items.length],
  );
}

/**
 * Index in `[0, total)` that advances once per page load and wraps around.
 * Null on the server and on hydration, until the stored index is read.
 * Pages stay mounted when the user leaves them, so `advanceOnReturn` is what
 * also advances the index on coming back without a reload.
 */
export function useReloadRotationIndex(
  storageKey: string,
  total: number,
  { advanceOnReturn = false }: { advanceOnReturn?: boolean } = {},
): number | null {
  const [index, setIndex] = useState<number | null>(null);
  const resolvedRef = useRef<number | null>(null);
  const forgetTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    window.clearTimeout(forgetTimerRef.current);
    if (total <= 1) {
      return;
    }

    if (resolvedRef.current === null) {
      let next = 0;
      try {
        const stored = Number.parseInt(
          window.sessionStorage.getItem(storageKey) ?? '',
          10,
        );
        next =
          Number.isFinite(stored) && stored >= 0 ? (stored + 1) % total : 0;
        window.sessionStorage.setItem(storageKey, String(next));
      } catch {
        // Ignore storage errors in restricted browsing contexts.
      }
      resolvedRef.current = next;
    }

    const target = resolvedRef.current;
    const frameId = window.requestAnimationFrame(() => setIndex(target));
    return () => {
      window.cancelAnimationFrame(frameId);
      if (advanceOnReturn) {
        // Deferred, so an effect that re-runs at once keeps its index.
        forgetTimerRef.current = window.setTimeout(() => {
          resolvedRef.current = null;
        });
      }
    };
  }, [advanceOnReturn, storageKey, total]);

  return total <= 1 ? 0 : index;
}

/** Same index, starting at 0 for content that is rendered on the server. */
export function useReloadRotation(storageKey: string, total: number): number {
  return useReloadRotationIndex(storageKey, total) ?? 0;
}
