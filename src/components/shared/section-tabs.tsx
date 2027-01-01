'use client';

import Link from 'next/link';
import { useLayoutEffect, useRef } from 'react';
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

const SECTION_STYLES: Record<
  SiteSection,
  {
    color: string;
    line: string;
    glow: string;
    icon: string;
    iconHover: string;
  }
> = {
  entertainment: {
    color: '--format-movie',
    line: 'bg-format-movie',
    glow: 'bg-format-movie-soft',
    icon: 'text-format-movie',
    iconHover: 'group-hover:text-format-movie',
  },
  games: {
    color: '--format-game',
    line: 'bg-format-game',
    glow: 'bg-format-game-soft',
    icon: 'text-format-game',
    iconHover: 'group-hover:text-format-game',
  },
  books: {
    color: '--format-book',
    line: 'bg-format-book',
    glow: 'bg-format-book-soft',
    icon: 'text-format-book',
    iconHover: 'group-hover:text-format-book',
  },
};

const ICON_PATHS: Record<SiteSection, string> = {
  entertainment: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4',
  games:
    'M7 7h10a5 5 0 0 1 4.9 6l-.7 3.4a2.6 2.6 0 0 1-4.5 1.2L14.5 15h-5l-2.2 2.6a2.6 2.6 0 0 1-4.5-1.2L2.1 13A5 5 0 0 1 7 7zM8 9.5v3M6.5 11h3M15 11h.01M17.5 11h.01',
  books:
    'M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zM12 6.5v13',
};

const SLIDE: KeyframeAnimationOptions = { duration: 300, easing: 'ease-out' };

/** Section of the last public page shown: each page draws its own tabs. */
let lastPageSection: SiteSection | null = null;

/**
 * Tabs of the site's sections. The active one takes the page colour and opens
 * towards it, lit from above in the section's own colour. With `onSelect` they
 * switch in place instead of leaving the page; without it, the tabs of the new
 * page slide from the section of the one before.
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
  const isPageNav = !onSelect;
  const indicatorRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!isPageNav) {
      return;
    }
    const previous = lastPageSection;
    lastPageSection = active;
    if (
      !previous ||
      previous === active ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const colors = [previous, active].map((key) => SECTION_STYLES[key].color);
    indicatorRef.current?.animate(
      {
        transform: [previous, active].map(
          (key) => `translateX(${ALL_SECTIONS.indexOf(key) * 100}%)`,
        ),
      },
      SLIDE,
    );
    glowRef.current?.animate(
      { backgroundColor: colors.map((color) => `var(${color}-soft)`) },
      SLIDE,
    );
    lineRef.current?.animate(
      { backgroundColor: colors.map((color) => `var(${color})`) },
      SLIDE,
    );
  }, [active, isPageNav]);

  const getTabClass = (key: SiteSection) =>
    `group flex h-full w-full flex-col items-center justify-center gap-1 px-1 text-center font-display text-[10px] font-bold uppercase leading-none min-[380px]:text-[11px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent-bright sm:flex-row sm:gap-2.5 sm:text-sm sm:tracking-[0.12em] ${
      key === active ? 'text-ink' : 'text-ink-secondary hover:text-ink'
    }`;
  const renderContent = (key: SiteSection) => (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`h-4 w-4 shrink-0 transition-colors sm:h-5 sm:w-5 ${
          key === active
            ? SECTION_STYLES[key].icon
            : SECTION_STYLES[key].iconHover
        }`}
      >
        <path d={ICON_PATHS[key]} />
      </svg>
      {t.sections[key]}
    </>
  );

  return (
    <nav
      aria-label={t.sections.navAria}
      className="relative h-12 w-full overflow-hidden bg-surface sm:h-14"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-px bg-line"
      />
      <div className="relative h-full">
        <div
          ref={indicatorRef}
          aria-hidden="true"
          className="absolute bottom-0 left-0 top-0 overflow-hidden border-x border-line bg-canvas transition-transform duration-300 ease-out motion-reduce:transition-none sm:top-1.5 sm:rounded-t-xl"
          style={{
            width: `${100 / sections.length}%`,
            transform: `translateX(${activeIndex * 100}%)`,
          }}
        >
          <div
            ref={glowRef}
            className={`absolute inset-0 transition-colors duration-300 motion-reduce:transition-none ${SECTION_STYLES[active].glow}`}
            style={{ maskImage: 'linear-gradient(to bottom, black, transparent)' }}
          />
          <div
            ref={lineRef}
            className={`relative h-0.5 transition-colors duration-300 motion-reduce:transition-none ${SECTION_STYLES[active].line}`}
          />
        </div>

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
                  {renderContent(key)}
                </button>
              ) : (
                <Link
                  href={HREFS[key]}
                  aria-current={key === active ? 'page' : undefined}
                  className={getTabClass(key)}
                >
                  {renderContent(key)}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
