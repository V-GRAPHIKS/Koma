import type { Metadata } from 'next';
import { GamesView } from '@/components/home/games-view';
import { SessionHeaderNav } from '@/components/home/session-header-nav';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { getLandingSearchRecommendations } from '@/lib/showcase/showcase-media';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.games,
  robots: { index: false },
};

export default async function GamesPage() {
  return (
    <GamesView
      searchRecommendations={await getLandingSearchRecommendations()}
      headerNavSlot={<SessionHeaderNav />}
    />
  );
}
