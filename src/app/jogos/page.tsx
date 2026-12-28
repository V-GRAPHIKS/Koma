import type { Metadata } from 'next';
import { GamesView } from '@/components/games/games-view';
import { SessionHeaderNav } from '@/components/home/session-header-nav';
import { getClassicGames, getMostPlayedGames } from '@/lib/games/featured-games';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { getLandingSearchRecommendations } from '@/lib/showcase/showcase-media';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.games,
  robots: { index: false },
};

export default async function GamesPage() {
  const [classicGames, popularGames, searchRecommendations] =
    await Promise.all([
      getClassicGames(),
      getMostPlayedGames(),
      getLandingSearchRecommendations(),
    ]);

  return (
    <GamesView
      classicGames={classicGames}
      popularGames={popularGames}
      searchRecommendations={searchRecommendations}
      headerNavSlot={<SessionHeaderNav />}
    />
  );
}
