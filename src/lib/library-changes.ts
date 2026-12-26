/**
 * Counts library changes made outside the library page. Next keeps visited
 * pages alive, so the library compares this to know its data went stale.
 */
let version = 0;

export function markLibraryChanged(): void {
  version += 1;
}

export function getLibraryVersion(): number {
  return version;
}
