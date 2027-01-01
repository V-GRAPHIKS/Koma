import { useCallback, useEffect, useRef } from 'react';
import { startPoller, type Poller } from '@/components/messages/poller';

/** Runs `check` while mounted. Returns the function that reports activity. */
export function usePolling(
  check: (signal: AbortSignal) => void,
  minDelayMs: number,
): () => void {
  const pollerRef = useRef<Poller | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const poller = startPoller({
      check: () => check(controller.signal),
      minDelayMs,
      isVisible: () => document.visibilityState === 'visible',
    });
    pollerRef.current = poller;
    document.addEventListener('visibilitychange', poller.visibilityChanged);
    return () => {
      controller.abort();
      poller.stop();
      pollerRef.current = null;
      document.removeEventListener(
        'visibilitychange',
        poller.visibilityChanged,
      );
    };
  }, [check, minDelayMs]);

  return useCallback(() => pollerRef.current?.markActive(), []);
}
