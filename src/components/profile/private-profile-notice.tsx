'use client';

import { useI18n } from '@/components/providers/preferences-provider';

/** Shown instead of the library to people who are not friends. */
export function PrivateProfileNotice() {
  const { t } = useI18n();

  return (
    <section className="velvet-surface flex flex-col items-center rounded-3xl border-line-strong px-6 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line-strong bg-elevated text-ink-secondary">
        <svg
          aria-hidden="true"
          viewBox="0 0 18 18"
          fill="none"
          className="h-6 w-6"
        >
          <rect
            x="3.5"
            y="8"
            width="11"
            height="7.25"
            rx="2"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M5.75 8V5.75a3.25 3.25 0 0 1 6.5 0V8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <h2 className="mt-4 font-display text-lg font-bold text-ink">
        {t.publicProfile.privateTitle}
      </h2>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-secondary">
        {t.publicProfile.privateHint}
      </p>
    </section>
  );
}
