import type { EntryStatus } from '@/types/media';

/** The order of the groups in the library, on the shelf and in the grid. */
export const STATUS_ORDER: readonly EntryStatus[] = [
  'watching',
  'completed',
  'planned',
  'dropped',
];

/** Groups the entries by status, keeping the order inside each group. */
export function groupByStatus<T extends { status: EntryStatus }>(
  entries: readonly T[],
): T[] {
  return STATUS_ORDER.flatMap((status) =>
    entries.filter((entry) => entry.status === status),
  );
}
