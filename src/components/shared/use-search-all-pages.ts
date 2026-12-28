import { useLayoutEffect, useRef } from 'react';

/**
 * The title filter only looks at the loaded pages, and the grid that loads more
 * is gone when none of them match: keep loading until something does.
 */
export function useSearchAllPages({
  query,
  hasMatches,
  nextCursor,
  isLoading,
  onLoadMore,
}: {
  query: string;
  hasMatches: boolean;
  nextCursor: string | null;
  isLoading: boolean;
  onLoadMore: () => void;
}) {
  const lastAttemptRef = useRef<string | null>(null);

  // Before paint, so the empty state does not flash between pages.
  useLayoutEffect(() => {
    if (!query.trim() || hasMatches || nextCursor === null || isLoading) {
      return;
    }

    // A page that failed is only tried again when the text changes.
    const attempt = `${nextCursor}:${query}`;
    if (lastAttemptRef.current === attempt) {
      return;
    }
    lastAttemptRef.current = attempt;
    onLoadMore();
  }, [hasMatches, isLoading, nextCursor, onLoadMore, query]);
}
