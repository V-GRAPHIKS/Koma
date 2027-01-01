'use client';

import { useState } from 'react';
import { useI18n } from '@/components/providers/preferences-provider';

export type RemoveMediaResult = 'removed' | 'needs-confirmation' | 'failed';

/** The "saved" label of a search result, which also takes the title out. */
export function RemoveSavedButton({
  title,
  onRemove,
}: {
  title: string;
  onRemove: (isConfirmed: boolean) => Promise<RemoveMediaResult>;
}) {
  const { t } = useI18n();
  const [isRemoving, setIsRemoving] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  const handleClick = async () => {
    setIsRemoving(true);
    const result = await onRemove(isConfirming);
    setIsConfirming(result === 'needs-confirmation');
    setIsRemoving(false);
  };

  const isPlain = !isRemoving && !isConfirming;

  return (
    <div className="flex max-w-32 flex-col items-end gap-1.5">
      <button
        type="button"
        disabled={isRemoving}
        onClick={() => void handleClick()}
        onBlur={() => setIsConfirming(false)}
        aria-label={
          isPlain
            ? `${t.library.search.saved}. ${t.library.search.remove}: ${title}`
            : undefined
        }
        title={isPlain ? t.library.search.remove : undefined}
        className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold leading-none whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-bright disabled:cursor-wait disabled:opacity-60 ${
          isConfirming
            ? 'border-status-dropped/50 bg-status-dropped-soft text-status-dropped'
            : 'border-status-completed/35 bg-status-completed-soft text-status-completed hover:border-status-completed/80'
        }`}
      >
        {isPlain ? (
          <>
            {t.library.search.saved}
            <span aria-hidden="true">✕</span>
          </>
        ) : isRemoving ? (
          t.library.search.removing
        ) : (
          t.library.search.confirmRemove
        )}
      </button>
      <p
        aria-live="polite"
        className="text-right text-xs text-ink-muted empty:hidden"
      >
        {isConfirming ? t.landing.search.libraryRemoveWarning : null}
      </p>
    </div>
  );
}
