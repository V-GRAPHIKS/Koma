'use client';

import { useId, useRef, useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';
import { useDialogScroll } from '@/components/shared/use-dialog-scroll';
import type { SiteSection } from '@/types/media';

const DIALOG_BUTTON_CLASSES =
  'inline-flex h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright disabled:cursor-wait disabled:opacity-60';

/** Removes every title of the open section, after a confirmation. */
export function ClearLibraryButton({
  section,
  total,
  variant,
  onClear,
}: {
  section: SiteSection;
  /** Titles in the whole section, whatever filter is on. */
  total: number;
  /** The toolbar has little room, so its label is shorter. */
  variant: 'toolbar' | 'sidebar';
  onClear: () => Promise<void>;
}) {
  const { t } = useI18n();
  const copy = { ...t.library.clear, ...t.library.clear.sections[section] };
  const titleId = useId();
  const warningId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  useDialogScroll(isOpen);

  function open() {
    setHasFailed(false);
    setIsOpen(true);
    dialogRef.current?.showModal();
  }

  async function clear() {
    setIsClearing(true);
    setHasFailed(false);
    try {
      // The page reloads when this works, so the buttons stay disabled.
      await onClear();
    } catch {
      setHasFailed(true);
      setIsClearing(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label={copy.button}
        title={copy.button}
        aria-haspopup="dialog"
        className={`h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-line-strong bg-surface px-2.5 text-xs font-semibold leading-none whitespace-nowrap text-ink-secondary shadow-xs transition hover:border-status-dropped/60 hover:text-status-dropped focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright dark:bg-canvas ${
          variant === 'toolbar' ? 'inline-flex lg:hidden' : 'flex w-full'
        }`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className="h-3.5 w-3.5 shrink-0"
        >
          <path
            d="M2.5 4.25h11M6 4V2.5h4V4M4 4.5l.6 9h6.8l.6-9M6.75 7v4M9.25 7v4"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {variant === 'toolbar' ? (
          <>
            <span className="hidden min-[360px]:inline sm:hidden">
              {copy.buttonShort}
            </span>
            <span className="hidden sm:inline">{copy.button}</span>
          </>
        ) : (
          <span>{copy.button}</span>
        )}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={warningId}
        onClose={() => setIsOpen(false)}
        // The library's own shortcuts must not open anything behind this.
        onKeyDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          // Only the backdrop: everything visible is inside the panel.
          if (event.target === event.currentTarget) {
            event.currentTarget.close();
          }
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line-strong bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/75"
      >
        <div
          data-dialog-scroll
          className="max-h-[85dvh] space-y-5 overflow-y-auto p-5 sm:p-6"
        >
          <h2
            id={titleId}
            className="font-display text-xl font-bold tracking-tight"
          >
            {copy.title}
          </h2>
          <div id={warningId} className="space-y-3">
            <p className="text-base leading-relaxed text-ink-secondary">
              {copy.warning}
            </p>
            <p className="text-sm font-semibold tabular-nums">
              {copy.totalLabel}: {total}
            </p>
          </div>
          {hasFailed ? (
            <p role="alert" className="text-sm font-medium text-status-dropped">
              {copy.failed}
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isClearing}
              onClick={() => dialogRef.current?.close()}
              className={`${DIALOG_BUTTON_CLASSES} border border-line-strong bg-surface text-ink hover:bg-elevated`}
            >
              {copy.cancel}
            </button>
            <button
              type="button"
              disabled={isClearing}
              onClick={() => void clear()}
              className={`${DIALOG_BUTTON_CLASSES} border border-status-dropped/50 bg-status-dropped-soft text-status-dropped hover:bg-status-dropped hover:text-canvas`}
            >
              {isClearing ? copy.clearing : copy.confirm}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
