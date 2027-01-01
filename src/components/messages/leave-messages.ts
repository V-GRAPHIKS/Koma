/** The part used here of a browser API TypeScript does not describe yet. */
interface HistoryNavigation {
  currentEntry: { index: number } | null;
  entries: () => { url: string | null }[];
}

/** Pages that make no sense to go back to. */
const SKIPPED_PATHS = ['/messages', '/login', '/register'];

/**
 * How many steps back in the history the page open before the messages is, or
 * null when there is none. Each conversation adds a step, so one is not enough.
 */
export function stepsToPreviousPage(
  urls: readonly (string | null)[],
  currentIndex: number,
): number | null {
  for (let index = currentIndex - 1; index >= 0; index -= 1) {
    const url = urls[index];
    if (url && !SKIPPED_PATHS.includes(new URL(url).pathname)) {
      return currentIndex - index;
    }
  }
  return null;
}

/** Returns to the page open before the messages; false when there is none. */
export function goToPreviousPage(): boolean {
  // Missing in older browsers.
  const { navigation } = window as { navigation?: HistoryNavigation };
  const currentIndex = navigation?.currentEntry?.index;
  if (!navigation || currentIndex === undefined) {
    return false;
  }

  const steps = stepsToPreviousPage(
    navigation.entries().map(({ url }) => url),
    currentIndex,
  );
  if (steps === null) {
    return false;
  }
  window.history.go(-steps);
  return true;
}
