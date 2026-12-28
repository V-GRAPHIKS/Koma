'use client';

import Link from 'next/link';
import { useI18n } from '@/components/providers/preferences-provider';

export type SiteSection = 'entertainment' | 'games' | 'books';

const SECTIONS: readonly { key: SiteSection; href: string }[] = [
  { key: 'entertainment', href: '/' },
  { key: 'games', href: '/jogos' },
  { key: 'books', href: '/livros' },
];

/**
 * Tabs of the site's sections. The active one takes the page colour and opens
 * towards it, so it reads as part of the content below.
 */
export function SectionTabs({ active }: { active: SiteSection }) {
  const { t } = useI18n();
  const activeIndex = SECTIONS.findIndex(({ key }) => key === active);

  return (
    <nav
      aria-label={t.sections.navAria}
      className="relative h-12 w-full overflow-hidden bg-surface sm:h-14"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-px bg-accent-bright/55"
      />
      <div
        aria-hidden="true"
        className="absolute inset-y-0 w-1/3 bg-canvas"
        style={{ left: `${(activeIndex / SECTIONS.length) * 100}%` }}
      />

      {SECTIONS.slice(1).map(({ key }, index) => {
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
            style={{ left: `${((index + 1) / SECTIONS.length) * 100}%` }}
          >
            {isActiveEdge ? (
              <>
                <rect width="64" height="56" className="fill-surface" />
                <path
                  d="M0 0C34 0 30 56 64 56H0Z"
                  className="fill-canvas"
                />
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

      <ul className="relative grid h-full grid-cols-3">
        {SECTIONS.map(({ key, href }) => (
          <li key={key} className="min-w-0">
            <Link
              href={href}
              aria-current={key === active ? 'page' : undefined}
              className={`flex h-full items-center justify-center px-1 text-center font-display text-[11px] font-bold uppercase leading-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent-bright sm:text-sm sm:tracking-[0.12em] ${
                key === active
                  ? 'text-ink'
                  : 'text-accent-bright/85 hover:text-ink'
              }`}
            >
              {t.sections[key]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
