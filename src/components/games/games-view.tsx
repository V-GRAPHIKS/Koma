'use client';

import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { DisplayCarousel } from '@/components/books/display-carousel';
import { FinalCta } from '@/components/home/final-cta';
import { HeroStage, type HeroSlide } from '@/components/home/hero-stage';
import { HowItWorks } from '@/components/home/how-it-works';
import { LandingSearch } from '@/components/home/landing-search';
import { useI18n } from '@/components/providers/preferences-provider';
import { SiteFooter } from '@/components/shared/site-footer';
import { SiteHeader } from '@/components/shared/site-header';
import { SKIP_TARGET } from '@/components/shared/skip-target';
import { GAMES_IN_LIBRARY } from '@/lib/games/library-support';
import type { GameBanner, GameItem } from '@/types/games';
import { GameCaseFront, GameCaseSpine } from './game-case-front';
import { GameStage } from './game-stage';

function GameRow({
  title,
  subtitle,
  games,
  rows = 1,
  openId,
  onOpen,
}: {
  title: string;
  subtitle: string;
  games: readonly GameItem[];
  /** Rows of cases, one above the other. */
  rows?: number;
  openId: string | null;
  onOpen: (game: GameItem) => void;
}) {
  const { t } = useI18n();
  if (games.length === 0) {
    return null;
  }
  const rowSize = Math.ceil(games.length / rows);

  return (
    <div className="mb-4 sm:mb-6">
      <div className="px-1.5 sm:px-16">
        <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          {title}
        </h2>
        <p className="mt-1.5 text-sm text-ink-secondary">{subtitle}</p>
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <DisplayCarousel
          key={row}
          label={title}
          previousLabel={t.games.previousAria}
          nextLabel={t.games.nextAria}
        >
          {games.slice(row * rowSize, (row + 1) * rowSize).map((game) => (
            <li key={game.id} className="book-display">
              <button
                type="button"
                onClick={() => onOpen(game)}
                aria-label={`${t.games.openAriaPrefix} ${game.title}`}
                className="book-display-button game-display-button"
              >
                <span aria-hidden="true" className="book-display-light" />
                <span
                  data-cover={game.id}
                  data-out={openId === game.id || undefined}
                  className="book-display-lift"
                >
                  <span className="game-case-model">
                    <GameCaseFront game={game} />
                    <GameCaseSpine game={game} />
                  </span>
                </span>
                <span aria-hidden="true" className="book-display-caption">
                  <strong className="block truncate text-sm font-semibold text-ink">
                    {game.title}
                  </strong>
                  <span className="block truncate text-xs text-ink-secondary">
                    {[game.studio, game.releaseYear]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </DisplayCarousel>
      ))}
    </div>
  );
}

/** A disc that spins and stops, like the one inside each case. */
function DiscDemo({ coverUrl }: { coverUrl: string | undefined }) {
  const { t } = useI18n();
  return (
    <div aria-hidden="true" className="flex flex-col items-center gap-4">
      <div className="game-disc-demo">
        <span
          className="game-disc-face"
          style={
            coverUrl ? { backgroundImage: `url("${coverUrl}")` } : undefined
          }
        />
        <span className="game-disc-shine" />
        <span className="game-disc-hub" />
      </div>
      <span className="game-disc-play">
        <svg viewBox="0 0 12 12" fill="currentColor">
          <path d="M2.5 1.2v9.6L10.8 6z" />
        </svg>
        {t.games.watchTrailer}
      </span>
    </div>
  );
}

const HERO_VISUALS = [
  { backdropId: 'dune', visualKey: 'dune-2' },
  { backdropId: 'severance', visualKey: 'severance' },
  { backdropId: 'frieren', visualKey: 'frieren' },
] as const;

export function GamesView({
  banners,
  recentGames,
  classicGames,
  popularGames,
  heroCtaSlot,
  headerNavSlot,
  finalCtaSlot,
}: {
  banners: GameBanner[];
  recentGames: GameItem[];
  classicGames: GameItem[];
  popularGames: GameItem[];
  heroCtaSlot: ReactNode;
  headerNavSlot: ReactNode;
  finalCtaSlot: ReactNode;
}) {
  const { locale, t } = useI18n();
  const [opened, setOpened] = useState<GameItem | null>(null);
  const close = useCallback(() => setOpened(null), []);
  const isEmpty =
    recentGames.length + classicGames.length + popularGames.length === 0;
  const slides = useMemo(
    () =>
      banners.map((game, index): HeroSlide => ({
        id: game.id,
        ...HERO_VISUALS[index % HERO_VISUALS.length],
        title: game.title,
        meta: [game.studio, game.releaseYear].filter(Boolean).join(' · '),
        dotClass: 'bg-format-game',
        score: game.playerScore ? (game.playerScore / 10).toFixed(1) : null,
        synopsis: game.summary[locale],
        posterUrl: game.coverUrl,
        backdropUrl: game.backdropUrl,
      })),
    [banners, locale],
  );
  const ctaPosterUrls = [...recentGames, ...classicGames, ...popularGames].map(
    (game) => game.coverUrl,
  );
  const findCover = (id: string) =>
    classicGames.find((game) => game.id === id)?.coverUrl;

  return (
    <div className="relative flex min-h-screen w-full min-w-0 flex-1 flex-col overflow-x-clip bg-canvas text-ink">
      <SiteHeader
        section="games"
        search={
          <LandingSearch
            section="games"
            recommendations={[...recentGames, ...classicGames, ...popularGames]}
            onOpenGame={setOpened}
          />
        }
        navSlot={headerNavSlot}
      />
      <main
        {...SKIP_TARGET}
        data-accent="games"
        className="min-w-0 flex-1 scroll-mt-16 outline-none"
      >
        <HeroStage
          slides={slides}
          storageKey="koma-games-hero-batch-idx"
          copy={t.games.hero}
          ctaSlot={heroCtaSlot}
        />
        <div className="mx-auto w-full max-w-[1800px] px-2.5 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10">
          <GameRow
            title={t.games.recentTitle}
            subtitle={t.games.recentSubtitle}
            games={recentGames}
            openId={opened?.id ?? null}
            onOpen={setOpened}
          />
          <GameRow
            title={t.games.classicsTitle}
            subtitle={t.games.classicsSubtitle}
            games={classicGames}
            openId={opened?.id ?? null}
            onOpen={setOpened}
          />
          <GameRow
            title={t.games.popularTitle}
            subtitle={t.games.popularSubtitle}
            games={popularGames}
            rows={2}
            openId={opened?.id ?? null}
            onOpen={setOpened}
          />
          {isEmpty ? (
            <div className="velvet-surface mx-auto max-w-xl rounded-3xl px-6 py-14 text-center">
              <h2 className="font-display text-xl font-extrabold">
                {t.games.unavailableTitle}
              </h2>
              <p className="mt-2 text-sm text-ink-secondary">
                {t.games.unavailableHint}
              </p>
            </div>
          ) : null}
        </div>
        <HowItWorks
          section="games"
          subtitle={t.games.howItWorks.subtitle}
          items={t.games.howItWorks.items}
          canSave={GAMES_IN_LIBRARY}
          fourthDemo={<DiscDemo coverUrl={findCover('75235')} />}
          examples={{
            query: 'God of War',
            search: {
              title: 'God of War',
              year: 2018,
              posterUrl: findCover('19560'),
            },
            progress: {
              title: 'Red Dead Redemption 2',
              year: 2018,
              posterUrl: findCover('25076'),
            },
            chat: {
              message: t.games.howItWorks.chatMessage,
              reply: t.games.howItWorks.chatReply,
            },
          }}
        />
        <FinalCta posterUrls={ctaPosterUrls} actionsSlot={finalCtaSlot} />
      </main>
      <SiteFooter />
      {opened ? (
        <GameStage
          key={opened.id}
          game={opened}
          accent="games"
          onClosed={close}
        />
      ) : null}
    </div>
  );
}
