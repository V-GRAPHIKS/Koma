'use client';

import { useI18n } from '@/components/providers/preferences-provider';
import { KomaLogo } from '@/components/shared/koma-logo';
import { SiteFooterLinks } from '@/components/shared/site-footer-links';

const SOURCES: Readonly<Record<string, string>> = {
  TMDB: 'https://www.themoviedb.org',
  'Open Library': 'https://openlibrary.org',
  MangaUpdates: 'https://www.mangaupdates.com',
  'IGDB.com': 'https://www.igdb.com',
  Steam: 'https://store.steampowered.com',
};
const SOURCE_NAMES = /(TMDB|Open Library|MangaUpdates|IGDB\.com|Steam)/;

/** The credits, with the first mention of each source as a link to it. */
function Credits({ text }: { text: string }) {
  const parts = text.split(SOURCE_NAMES);
  return parts.map((part, index) =>
    part in SOURCES && parts.indexOf(part) === index ? (
      <a
        key={index}
        href={SOURCES[part]}
        target="_blank"
        rel="noopener"
        className="underline underline-offset-2 transition-colors hover:text-ink"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export function SiteFooter() {
  const { t } = useI18n();

  return (
    <footer className="border-t border-line bg-surface/50 py-8">
      <div className="mx-auto w-full max-w-[1920px] space-y-4 px-4 text-sm text-ink-muted sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <KomaLogo variant="full" size="sm" />
          <SiteFooterLinks />
        </div>
        <div className="flex flex-col gap-5 border-t border-line pt-4 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
          <div className="max-w-prose space-y-3">
            {/* TMDB asks for its own logo, unchanged and smaller than ours. */}
            <a
              href={SOURCES.TMDB}
              target="_blank"
              rel="noopener"
              className="inline-block py-1"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logos/tmdb.svg"
                alt="TMDB"
                width={92}
                height={12}
                loading="lazy"
              />
            </a>
            <p className="leading-relaxed">
              <Credits
                text={`${t.landing.footer.attribution} ${t.books.footerCredit} ${t.games.footerCredit}`}
              />
            </p>
          </div>
          <p className="shrink-0 text-base font-medium leading-relaxed text-ink-secondary">
            {t.landing.footer.copyright}
          </p>
        </div>
      </div>
    </footer>
  );
}
