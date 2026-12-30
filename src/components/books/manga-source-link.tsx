'use client';

import { useI18n } from '@/components/providers/preferences-provider';

/** MangaUpdates asks for a link to the page the data came from. */
export function MangaSourceLink({ externalId }: { externalId: string }) {
  const { t } = useI18n();

  return (
    <p className="mt-3 text-xs text-ink-muted">
      <a
        // Their addresses have the same number, in base 36 and seven places.
        href={`https://www.mangaupdates.com/series/${Number(externalId).toString(36).padStart(7, '0')}`}
        target="_blank"
        rel="noopener"
        className="underline underline-offset-2 hover:text-ink"
      >
        {t.books.mangaSource}
      </a>
    </p>
  );
}
