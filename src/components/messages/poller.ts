const IDLE_AFTER_MS = 60_000;
const VERY_IDLE_AFTER_MS = 5 * 60_000;

/** How long to wait for the next check, given how long nothing happened. */
export function pollDelay(idleMs: number, minDelayMs: number): number {
  if (idleMs >= VERY_IDLE_AFTER_MS) {
    return Math.max(60_000, minDelayMs);
  }
  return idleMs >= IDLE_AFTER_MS ? Math.max(15_000, minDelayMs) : minDelayMs;
}

export interface Poller {
  /** Something happened: go back to the fast pace. */
  markActive: () => void;
  /** Call when the tab is shown or hidden. */
  visibilityChanged: () => void;
  stop: () => void;
}

/**
 * Calls `check` now and then repeatedly: often while there is activity, less
 * and less while there is none, and never while the tab is hidden.
 */
export function startPoller({
  check,
  minDelayMs,
  isVisible,
}: {
  check: () => void;
  minDelayMs: number;
  isVisible: () => boolean;
}): Poller {
  let lastActiveAt = Date.now();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let isStopped = false;

  const run = () => {
    clearTimeout(timeoutId);
    if (isStopped || !isVisible()) {
      return;
    }
    timeoutId = setTimeout(
      run,
      pollDelay(Date.now() - lastActiveAt, minDelayMs),
    );
    check();
  };

  run();
  return {
    markActive() {
      const wasSlow =
        pollDelay(Date.now() - lastActiveAt, minDelayMs) > minDelayMs;
      lastActiveAt = Date.now();
      // At the fast pace the next check is already close.
      if (wasSlow) {
        run();
      }
    },
    visibilityChanged() {
      lastActiveAt = Date.now();
      run();
    },
    stop() {
      isStopped = true;
      clearTimeout(timeoutId);
    },
  };
}
