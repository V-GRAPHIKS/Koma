import type { UserEntryMediaDTO } from '@/types/media';

/** Films, series and anime come from different catalogues: ids may repeat. */
export function getFilmCoverId(
  media: Pick<UserEntryMediaDTO, 'type' | 'externalId'>,
): string {
  return `${media.type}-${media.externalId}`;
}
