'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import { SKIP_TARGET } from '@/components/shared/skip-target';

/** First stop of the Tab key: goes past the header, straight to the content. */
export function SkipLink() {
  const { t } = useI18n();
  return (
    <a
      href={`#${SKIP_TARGET.id}`}
      onClick={(event) => {
        // No "#conteudo" in the address, which would end up in copied links.
        event.preventDefault();
        const target = document.getElementById(SKIP_TARGET.id);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView();
      }}
      className="fixed left-3 top-3 z-50 -translate-y-20 rounded-xl border border-line-strong bg-elevated px-4 py-2.5 text-sm font-semibold text-ink focus-visible:translate-y-0 focus-visible:outline-2 focus-visible:outline-accent-bright"
    >
      {t.common.skipToContent}
    </a>
  );
}
