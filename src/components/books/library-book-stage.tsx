'use client';

import { isManga } from '@/lib/books/manga';
import { useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  BOOK_PAGE_STEP,
  type EntryOptimisticPatch,
} from '@/components/library/entry-card';
import type { EntryStatus, UserEntryDTO } from '@/types/media';
import { BookFactsPage } from './book-facts-page';
import { BookStage, useCloseBook } from './book-stage';

const MAX_REVIEW_LENGTH = 2000;
const STATUSES: readonly EntryStatus[] = [
  'watching',
  'completed',
  'planned',
  'dropped',
];
const STATUS_CLASSES: Record<EntryStatus, string> = {
  watching:
    'aria-pressed:border-status-watching/60 aria-pressed:bg-status-watching-soft aria-pressed:text-status-watching',
  completed:
    'aria-pressed:border-status-completed/60 aria-pressed:bg-status-completed-soft aria-pressed:text-status-completed',
  planned:
    'aria-pressed:border-status-planned/60 aria-pressed:bg-status-planned-soft aria-pressed:text-status-planned',
  dropped:
    'aria-pressed:border-status-abandoned/60 aria-pressed:bg-status-abandoned-soft aria-pressed:text-status-abandoned',
};
const STEP_BUTTON =
  'inline-flex h-11 items-center justify-center rounded-xl border px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40';

interface Draft {
  status: EntryStatus;
  progress: number;
  score: number | null;
  review: string;
  /** What "Completed" replaced, to give it back when it is undone. */
  beforeCompleted: { status: EntryStatus; progress: number } | null;
}

function BookEditor({
  entry,
  draft,
  onDraftChange,
  onSave,
  onDelete,
}: {
  entry: UserEntryDTO;
  draft: Draft;
  onDraftChange: (draft: Draft) => void;
  onSave: (entryId: string, patch: EntryOptimisticPatch) => void;
  onDelete: (entryId: string) => void;
}) {
  const { t } = useI18n();
  const closeBook = useCloseBook();
  const total = entry.media.totalEpisodes;
  const manga = isManga(entry.media);
  const step = manga ? 1 : BOOK_PAGE_STEP;
  const unknownTotal = manga ? t.books.unknownChapters : t.books.unknownPages;
  const { status, progress, score, review, beforeCompleted } = draft;
  const percent = total ? Math.round((progress / total) * 100) : null;
  const statusLabels: Record<EntryStatus, string> = {
    watching: t.common.statuses.reading,
    completed: t.common.statuses.completed,
    planned: t.common.statuses.planned,
    dropped: t.common.statuses.dropped,
  };

  function changeProgress(value: number) {
    const next = Math.min(total ?? Infinity, Math.max(0, Math.trunc(value)));
    onDraftChange({
      ...draft,
      progress: next,
      beforeCompleted: null,
      status: total !== null && next === total ? 'completed' : status,
    });
  }

  function changeStatus(next: EntryStatus) {
    if (next !== 'completed') {
      onDraftChange({
        ...draft,
        status: next,
        progress: beforeCompleted?.progress ?? progress,
        beforeCompleted: null,
      });
    } else if (status !== 'completed') {
      onDraftChange({
        ...draft,
        status: 'completed',
        progress: total ?? progress,
        beforeCompleted: { status, progress },
      });
    } else if (beforeCompleted) {
      onDraftChange({ ...draft, ...beforeCompleted, beforeCompleted: null });
    }
  }

  function save() {
    const nextReview = review.trim() || null;
    const patch: EntryOptimisticPatch = {};
    if (status !== entry.status) {
      patch.status = status;
    }
    if (progress !== entry.progress) {
      patch.progress = progress;
    }
    if (score !== entry.score) {
      patch.score = score;
    }
    if (nextReview !== entry.review) {
      patch.review = nextReview;
    }
    if (Object.keys(patch).length > 0) {
      onSave(entry.id, patch);
    }
    void closeBook();
  }

  const heading =
    'mb-2 flex items-baseline justify-between gap-3 text-sm font-semibold text-ink-muted';

  return (
    <div className="space-y-5">
      <section>
        <h3 className={heading}>{t.detailModal.statusLabel}</h3>
        <div className="grid grid-cols-2 gap-2">
          {STATUSES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={status === value}
              onClick={() => changeStatus(value)}
              className={`inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-3 text-sm font-semibold text-ink-secondary transition hover:bg-elevated ${STATUS_CLASSES[value]}`}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full bg-current"
              />
              <span className="truncate">{statusLabels[value]}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className={heading}>
          <label htmlFor="book-progress">{manga ? t.books.chaptersProgress : t.books.progress}</label>
          {percent !== null ? (
            <span className="tabular-nums text-ink">{percent}%</span>
          ) : null}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <input
            id="book-progress"
            type="number"
            inputMode="numeric"
            min={0}
            max={total ?? undefined}
            value={progress}
            onChange={(event) => changeProgress(Number(event.target.value))}
            className="h-11 w-20 rounded-xl border border-line-strong bg-canvas text-center text-lg font-bold tabular-nums text-ink focus:border-accent-bright focus:outline-none"
          />
          <span className="text-sm text-ink-secondary">
            {total !== null
              ? `${t.books.progressOf} ${total}`
              : unknownTotal}
          </span>
          <button
            type="button"
            disabled={progress === 0}
            onClick={() => changeProgress(progress - step)}
            aria-label={`${manga ? t.library.card.decrementAriaPrefix : t.books.decrementAriaPrefix} ${entry.media.title}`}
            className={`${STEP_BUTTON} border-line-strong bg-elevated hover:border-accent-bright/60`}
          >
            −{step}
          </button>
          <button
            type="button"
            disabled={total !== null && progress >= total}
            onClick={() => changeProgress(progress + step)}
            aria-label={`${manga ? t.library.card.incrementAriaPrefix : t.books.incrementAriaPrefix} ${entry.media.title}`}
            className={`${STEP_BUTTON} border-accent bg-accent text-accent-ink hover:bg-accent-hover`}
          >
            +{step}
          </button>
        </div>
        {total !== null ? (
          <input
            type="range"
            min={0}
            max={total}
            value={progress}
            aria-label={t.books.progress}
            onChange={(event) => changeProgress(Number(event.target.value))}
            className="mt-3 w-full accent-accent-bright"
          />
        ) : null}
      </section>

      <section>
        <h3 className={heading}>
          {t.detailModal.scoreLabel}
          {score !== null ? (
            <span className="text-gold">
              ★ {score} / 10
              <button
                type="button"
                onClick={() => onDraftChange({ ...draft, score: null })}
                className="ml-3 text-xs text-accent-bright hover:underline"
              >
                {t.detailModal.clearScore}
              </button>
            </span>
          ) : null}
        </h3>
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={score === value}
              onClick={() =>
                onDraftChange({
                  ...draft,
                  score: score === value ? null : value,
                })
              }
              className={`h-10 rounded-lg text-sm font-semibold transition hover:ring-2 hover:ring-gold ${
                value <= (score ?? 0)
                  ? 'bg-gold text-canvas'
                  : 'bg-elevated text-ink-secondary'
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className={heading}>
          <label htmlFor="book-review">{t.detailModal.reviewLabel}</label>
          <span className="text-xs font-normal tabular-nums">
            {review.length} / {MAX_REVIEW_LENGTH}
          </span>
        </h3>
        <textarea
          id="book-review"
          value={review}
          maxLength={MAX_REVIEW_LENGTH}
          onChange={(event) =>
            onDraftChange({ ...draft, review: event.target.value })
          }
          placeholder={t.detailModal.reviewPlaceholder}
          className="block min-h-20 w-full resize-y rounded-xl border border-line-strong bg-canvas px-3 py-2.5 text-base text-ink placeholder:text-ink-muted focus:border-accent-bright focus:outline-none"
        />
      </section>

      <div className="flex flex-wrap gap-2 border-t border-line pt-4">
        <button
          type="button"
          onClick={() => void closeBook(() => onDelete(entry.id))}
          className="mr-auto inline-flex h-11 items-center justify-center rounded-xl border border-status-dropped/50 bg-status-dropped/10 px-3.5 text-xs font-semibold text-status-dropped transition hover:bg-status-dropped hover:text-canvas"
        >
          {t.detailModal.deleteButton}
        </button>
        <button
          type="button"
          onClick={() => void closeBook()}
          className="inline-flex h-11 items-center justify-center rounded-xl border border-line-strong px-3.5 text-xs font-semibold transition hover:bg-elevated"
        >
          {t.detailModal.cancel}
        </button>
        <button
          type="button"
          onClick={save}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-accent px-4 text-xs font-semibold text-accent-ink transition hover:bg-accent-hover"
        >
          {t.detailModal.save}
        </button>
      </div>
    </div>
  );
}

/** A book of the user's own shelf, open on its reading record. */
export function LibraryBookStage({
  entry,
  onClosed,
  onSave,
  onDelete,
}: {
  entry: UserEntryDTO;
  onClosed: () => void;
  onSave: (entryId: string, patch: EntryOptimisticPatch) => void;
  onDelete: (entryId: string) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<Draft>(() => ({
    status: entry.status,
    progress: entry.progress,
    score: entry.score,
    review: entry.review ?? '',
    beforeCompleted: null,
  }));

  return (
    <BookStage
      book={entry.media}
      readShare={draft.progress / (entry.media.totalEpisodes ?? 300)}
      onClosed={onClosed}
      left={
        <BookFactsPage
          book={entry.media}
          action={
            // Saved at once: it does not wait for "Save changes".
            <button
              type="button"
              aria-pressed={entry.isFavorite}
              onClick={() => onSave(entry.id, { isFavorite: !entry.isFavorite })}
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-line-strong px-3 text-xs font-semibold text-ink-secondary transition hover:bg-elevated aria-pressed:border-gold/60 aria-pressed:bg-gold/15 aria-pressed:text-gold"
            >
              <span aria-hidden="true">{entry.isFavorite ? '★' : '☆'}</span>
              {t.detailModal.favorite}
            </button>
          }
        />
      }
      right={
        <BookEditor
          entry={entry}
          draft={draft}
          onDraftChange={setDraft}
          onSave={onSave}
          onDelete={onDelete}
        />
      }
    />
  );
}
