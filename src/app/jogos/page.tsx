import type { Metadata } from 'next';
import { GamesView } from '@/components/games/games-view';
import { SessionFinalActions } from '@/components/home/session-final-actions';
import { SessionHeroActions } from '@/components/home/session-hero-actions';
import { SessionHeaderNav } from '@/components/home/session-header-nav';
import {
  getClassicGames,
  getGameBanners,
  getMostPlayedGames,
  getRecentGames,
} from '@/lib/games/featured-games';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { buildShareMetadata } from '@/lib/share-metadata';

const DESCRIPTION =
  'Os lançamentos mais recentes, os clássicos e os jogos mais jogados agora, em caixas que podes abrir.';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.games,
  description: DESCRIPTION,
  ...buildShareMetadata('Koma — Os teus jogos numa só coleção', DESCRIPTION),
};

export default async function GamesPage() {
  const [banners, recentGames, classicGames, mostPlayed] = await Promise.all([
    getGameBanners(),
    getRecentGames(),
    getClassicGames(),
    getMostPlayedGames(),
  ]);

  // Each game once: the latest releases are often the most played too.
  const recentIds = new Set(recentGames.map((game) => game.id));
  const popularGames = mostPlayed.filter((game) => !recentIds.has(game.id));

  return (
    <GamesView
      banners={banners}
      recentGames={recentGames}
      classicGames={classicGames}
      popularGames={popularGames}
      heroCtaSlot={<SessionHeroActions section="games" />}
      headerNavSlot={<SessionHeaderNav />}
      finalCtaSlot={<SessionFinalActions section="games" />}
    />
  );
}
