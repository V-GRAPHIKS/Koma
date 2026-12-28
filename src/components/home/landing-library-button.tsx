'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { markLibraryChanged } from '@/lib/library-changes';
import type {
  MediaDetailsDTO,
  UnifiedMediaItem,
  UserEntryDTO,
} from '@/types/media';

type LibraryState =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'ready'; entry: UserEntryDTO | null };

const BASE_CLASSES =
  'inline-flex min-h-10 items-center justify-center rounded-xl px-3.5 py-1.5 text-center text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright disabled:cursor-wait disabled:opacity-60';
/** Colours of every filled "+ Add" button. */
export const ADD_BUTTON_COLORS =
  'bg-accent text-accent-ink not-disabled:hover:bg-accent-bright/80 not-disabled:hover:ring-1 not-disabled:hover:ring-accent-bright';

export type LibraryChangeHandler = (
  change: 'added' | 'removed',
  entry: UserEntryDTO,
) => void;

/** Removing an entry also deletes whatever the user wrote on it. */
export function hasPersonalData(entry: UserEntryDTO): boolean {
  return (
    entry.score !== null ||
    entry.review !== null ||
    entry.progress > 0 ||
    entry.status !== 'planned'
  );
}

export function buildEntryLookupUrl(item: UnifiedMediaItem): string {
  return `/api/entries/lookup?${new URLSearchParams({
    source: item.source,
    type: item.type,
    externalId: item.externalId,
  }).toString()}`;
}

/** Adds the title to the signed-in user's library, or takes it out again. */
export function LandingLibraryButton({
  item,
  details,
  onChange,
}: {
  item: UnifiedMediaItem;
  details: MediaDetailsDTO;
  /** For the library page, which updates in place instead of reloading. */
  onChange?: LibraryChangeHandler;
}) {
  const { t } = useI18n();
  const [library, setLibrary] = useState<LibraryState>({ status: 'loading' });
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const lookupUrl = buildEntryLookupUrl(item);

  useEffect(() => {
    const controller = new AbortController();

    fetch(lookupUrl, { signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) {
          setLibrary({ status: 'guest' });
          return;
        }
        if (!response.ok) {
          throw new Error(`Lookup failed with HTTP ${response.status}.`);
        }
        const data = (await response.json()) as { entry: UserEntryDTO | null };
        setLibrary({ status: 'ready', entry: data.entry });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setHasFailed(true);
        }
      });

    return () => controller.abort();
  }, [attempt, lookupUrl]);

  const notifyChange: LibraryChangeHandler = (change, entry) => {
    if (onChange) {
      onChange(change, entry);
    } else {
      markLibraryChanged();
    }
  };

  const add = async () => {
    const response = await fetch('/api/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        media: {
          externalId: item.externalId,
          source: item.source,
          type: item.type,
          title: item.title,
          posterUrl: item.posterUrl ?? details.posterUrl,
          releaseYear: item.releaseYear ?? details.releaseYear,
          // The server fills in TV totals across all seasons.
          totalEpisodes:
            item.type === 'movie'
              ? 1
              : item.type === 'anime'
                ? (item.totalEpisodes ?? details.episodeCount)
                : null,
        },
        status: 'planned',
        progress: 0,
      }),
    });

    if (response.status === 409) {
      // Saved elsewhere meanwhile: read it again.
      setAttempt((value) => value + 1);
      return;
    }
    if (!response.ok) {
      throw new Error(`Add failed with HTTP ${response.status}.`);
    }
    const entry = (await response.json()) as UserEntryDTO;
    setLibrary({ status: 'ready', entry });
    notifyChange('added', entry);
  };

  const remove = async (entry: UserEntryDTO) => {
    const response = await fetch(`/api/entries/${entry.id}`, {
      method: 'DELETE',
    });
    // Already gone counts as removed.
    if (!response.ok && response.status !== 404) {
      throw new Error(`Remove failed with HTTP ${response.status}.`);
    }
    setLibrary({ status: 'ready', entry: null });
    notifyChange('removed', entry);
  };

  const handleClick = async () => {
    if (library.status !== 'ready') {
      return;
    }

    const { entry } = library;
    if (entry && hasPersonalData(entry) && !isConfirming) {
      setIsConfirming(true);
      return;
    }

    setIsSaving(true);
    setHasFailed(false);
    try {
      await (entry ? remove(entry) : add());
      setIsConfirming(false);
    } catch {
      setHasFailed(true);
    } finally {
      setIsSaving(false);
    }
  };

  if (library.status === 'guest') {
    return (
      <div className="space-y-1.5">
        <Link href="/login" className={`${BASE_CLASSES} ${ADD_BUTTON_COLORS}`}>
          {t.library.search.add}
        </Link>
        <p className="text-xs text-ink-muted">
          {t.landing.search.libraryLoginHint}
        </p>
      </div>
    );
  }

  const entry = library.status === 'ready' ? library.entry : null;
  const label = isSaving
    ? t.library.search.saving
    : isConfirming
      ? t.landing.search.libraryConfirmRemove
      : entry
        ? t.landing.search.libraryRemove
        : t.library.search.add;

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={library.status !== 'ready' || isSaving}
        aria-pressed={entry !== null}
        className={`${BASE_CLASSES} ${
          isConfirming
            ? 'border border-status-dropped/50 bg-status-dropped-soft text-status-dropped'
            : entry
              ? 'border border-status-completed/40 bg-status-completed-soft text-status-completed enabled:hover:border-status-completed enabled:hover:bg-status-completed/30'
              : ADD_BUTTON_COLORS
        }`}
      >
        {label}
      </button>
      <div aria-live="polite">
        {isConfirming ? (
          <p className="text-xs text-ink-muted">
            {t.landing.search.libraryRemoveWarning}
          </p>
        ) : null}
        {hasFailed ? (
          <p className="text-xs text-status-dropped">
            {t.landing.search.libraryFailed}{' '}
            {library.status === 'loading' ? (
              <button
                type="button"
                onClick={() => {
                  setHasFailed(false);
                  setAttempt((value) => value + 1);
                }}
                className="font-semibold underline underline-offset-2"
              >
                {t.landing.search.retry}
              </button>
            ) : null}
          </p>
        ) : null}
      </div>
    </div>
  );
}
