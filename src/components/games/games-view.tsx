"use client";

import { useCallback, useState, type ReactNode } from "react";
import { DisplayCarousel } from "@/components/books/display-carousel";
import { LandingSearch } from "@/components/home/landing-search";
import { useI18n } from "@/components/providers/preferences-provider";
import { SiteFooter } from "@/components/shared/site-footer";
import { SiteHeader } from "@/components/shared/site-header";
import type { GameItem } from "@/types/games";
import type { UnifiedMediaItem } from "@/types/media";
import { GameCaseFront, GameCaseSpine } from "./game-case-front";
import { GameStage } from "./game-stage";
import "./games.css";

function GameRow({
  title,
  subtitle,
  games,
  openId,
  onOpen,
}: {
  title: string;
  subtitle: string;
  games: readonly GameItem[];
  openId: string | null;
  onOpen: (game: GameItem) => void;
}) {
  const { t } = useI18n();
  if (games.length === 0) {
    return null;
  }

  return (
    <div className="mb-4 sm:mb-6">
      <div className="px-1.5 sm:px-16">
        <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          {title}
        </h2>
        <p className="mt-1.5 text-sm text-ink-secondary">{subtitle}</p>
      </div>
      <DisplayCarousel
        label={title}
        previousLabel={t.games.previousAria}
        nextLabel={t.games.nextAria}
      >
        {games.map((game) => (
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
                  {[game.studio, game.releaseYear].filter(Boolean).join(" · ")}
                </span>
              </span>
            </button>
          </li>
        ))}
      </DisplayCarousel>
    </div>
  );
}

export function GamesView({
  classicGames,
  popularGames,
  searchRecommendations,
  headerNavSlot,
}: {
  classicGames: GameItem[];
  popularGames: GameItem[];
  searchRecommendations: UnifiedMediaItem[];
  headerNavSlot: ReactNode;
}) {
  const { t } = useI18n();
  const [opened, setOpened] = useState<GameItem | null>(null);
  const close = useCallback(() => setOpened(null), []);
  const isEmpty = classicGames.length === 0 && popularGames.length === 0;

  return (
    <div className="relative flex min-h-screen w-full min-w-0 flex-1 flex-col overflow-x-clip bg-canvas text-ink">
      <SiteHeader
        section="games"
        search={<LandingSearch recommendations={searchRecommendations} />}
        navSlot={headerNavSlot}
      />
      <main className="mx-auto w-full min-w-0 max-w-[1800px] flex-1 px-2.5 pb-16 pt-8 sm:px-6 sm:pt-10 lg:px-10">
        <h1 className="sr-only">{t.sections.games}</h1>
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
        ) : (
          <p className="px-1.5 text-xs text-ink-muted sm:px-16">
            {t.games.source}
          </p>
        )}
      </main>
      <SiteFooter />
      {opened ? (
        <GameStage key={opened.id} game={opened} onClosed={close} />
      ) : null}
    </div>
  );
}
