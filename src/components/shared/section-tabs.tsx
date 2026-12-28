'use client';

import Link from 'next/link';
import { useI18n } from '@/components/providers/preferences-provider';
import type { SiteSection } from '@/types/media';

export type { SiteSection };

const HREFS: Record<SiteSection, string> = {
  entertainment: '/',
  games: '/jogos',
  books: '/livros',
};
const ALL_SECTIONS: readonly SiteSection[] = [
  'entertainment',
  'games',
  'books',
];

/**
 * Tabs of the site's sections. The active one takes the page colour and opens
 * towards it, so it reads as part of the content below. With `onSelect` they
 * switch in place instead of leaving the page.
 */
export function SectionTabs({
  active,
  sections = ALL_SECTIONS,
  onSelect,
}: {
  active: SiteSection;
  sections?: readonly SiteSection[];
  onSelect?: (section: SiteSection) => void;
}) {
  const { t } = useI18n();
  const activeIndex = sections.indexOf(active);
  const share = 100 / sections.length;
  const getTabClass = (key: SiteSection) =>
    `flex h-full w-full items-center justify-center px-1 text-center font-display text-[11px] font-bold uppercase leading-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent-bright sm:text-sm sm:tracking-[0.12em] ${
      key === active ? 'text-ink' : 'text-accent-bright/85 hover:text-ink'
    }`;

  return (
    <nav
      aria-label={t.sections.navAria}
      className="relative h-12 w-full overflow-hidden bg-surface [--edge:14px] sm:h-14 sm:[--edge:32px]"
    >
      {/* The line stops where each curve begins: only covered by the active
          tab, it showed through at some screen scales. */}
      {activeIndex > 0 ? (
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 h-px bg-accent-bright/55"
          style={{ width: `calc(${activeIndex * share}% - var(--edge))` }}
        />
      ) : null}
      {activeIndex < sections.length - 1 ? (
        <div
          aria-hidden="true"
          className="absolute bottom-0 right-0 h-px bg-accent-bright/55"
          style={{
            left: `calc(${(activeIndex + 1) * share}% + var(--edge))`,
          }}
        />
      ) : null}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 bg-canvas"
        style={{ left: `${activeIndex * share}%`, width: `${share}%` }}
      />

      {sections.slice(1).map((key, index) => {
        const isActiveEdge = index === activeIndex || index + 1 === activeIndex;
        return (
          <svg
            key={key}
            aria-hidden="true"
            viewBox="0 0 64 56"
            preserveAspectRatio="none"
            className={`absolute inset-y-0 h-full w-7 -translate-x-1/2 sm:w-16 ${
              index < activeIndex ? '-scale-x-100' : ''
            }`}
            style={{ left: `${(index + 1) * share}%` }}
          >
            {isActiveEdge ? (
              <>
                <rect width="64" height="56" className="fill-surface" />
                <path d="M0 0C34 0 30 56 64 56H0Z" className="fill-canvas" />
              </>
            ) : null}
            <path
              d="M0 0C34 0 30 55.5 64 55.5"
              fill="none"
              vectorEffect="non-scaling-stroke"
              strokeWidth="1.25"
              className="stroke-accent-bright/70"
            />
          </svg>
        );
      })}

      <ul className="relative flex h-full">
        {sections.map((key) => (
          <li key={key} className="min-w-0 flex-1">
            {onSelect ? (
              <button
                type="button"
                aria-pressed={key === active}
                onClick={() => onSelect(key)}
                className={getTabClass(key)}
              >
                {t.sections[key]}
              </button>
            ) : (
              <Link
                href={HREFS[key]}
                aria-current={key === active ? 'page' : undefined}
                className={getTabClass(key)}
              >
                {t.sections[key]}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
