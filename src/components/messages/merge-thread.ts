import type { MessageThreadDTO } from '@/types/media';

/** Joins what is on screen with the latest page read from the server. */
export function mergeLatestPage(
  current: MessageThreadDTO | null,
  latest: MessageThreadDTO,
): MessageThreadDTO {
  const newestShown = current?.messages.at(-1)?.id;
  const oldestLatest = latest.messages[0]?.id;
  if (
    !current ||
    newestShown === undefined ||
    oldestLatest === undefined ||
    // More than a page arrived meanwhile: joining would hide a gap.
    (oldestLatest > newestShown && latest.hasMore)
  ) {
    return latest;
  }

  const older = current.messages.filter(({ id }) => id < oldestLatest);
  // A message just sent can be missing from a page that was already on its way.
  const newestLatest = latest.messages.at(-1)?.id ?? 0;
  const newer = current.messages.filter(({ id }) => id > newestLatest);
  return {
    ...latest,
    messages: [...older, ...latest.messages, ...newer],
    hasMore: older.length > 0 ? current.hasMore : latest.hasMore,
  };
}
