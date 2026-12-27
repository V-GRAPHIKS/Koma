'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import type { Locale } from '@/lib/i18n/types';

const LOCALES: readonly Locale[] = ['pt', 'en'];

/** One button: a click anywhere on it switches to the other language. */
export function LocaleControls() {
  const { locale, toggleLocale, t } = useI18n();

  return (
    <button
      type="button"
      aria-label={t.common.languageSwitchLabel}
      title={t.common.languageSwitchLabel}
      onClick={toggleLocale}
      className="group inline-flex h-9 shrink-0 cursor-pointer items-center rounded-xl border border-line-strong bg-surface p-0.5 font-mono text-xs font-semibold tracking-wider text-ink shadow-xs transition hover:bg-elevated"
    >
      {LOCALES.map((option) => (
        <span
          key={option}
          className={`inline-flex h-full shrink-0 items-center justify-center rounded-[9px] px-1.5 uppercase leading-none whitespace-nowrap transition sm:px-2.5 ${
            locale === option
              ? 'bg-subtle text-ink shadow-xs ring-1 ring-line-strong'
              : 'text-ink-secondary group-hover:text-ink'
          }`}
        >
          {option}
        </span>
      ))}
    </button>
  );
}
