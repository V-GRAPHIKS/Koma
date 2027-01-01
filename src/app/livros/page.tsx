import type { Metadata } from 'next';
import { BooksView } from '@/components/books/books-view';
import { SessionFinalActions } from '@/components/home/session-final-actions';
import { SessionHeroActions } from '@/components/home/session-hero-actions';
import { SessionHeaderNav } from '@/components/home/session-header-nav';
import { getBookBanners, getKnownBooks } from '@/lib/books/banner-books';
import {
  getFeaturedBooks,
  getNewBooks,
  mixBooks,
} from '@/lib/books/featured-books';
import { getPopularManga } from '@/lib/entries/section-suggestions';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { buildShareMetadata } from '@/lib/share-metadata';

const DESCRIPTION =
  'Os livros acabados de sair e os mais procurados da semana, numa estante que podes abrir.';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.books,
  description: DESCRIPTION,
  ...buildShareMetadata('Koma — Os teus livros numa só estante', DESCRIPTION),
};

/** Eight sets of six, half of them manga. */
const MAX_SEARCH_SUGGESTIONS = 48;

export default async function BooksPage() {
  const [banners, knownBooks, newBooks, featuredBooks, manga] =
    await Promise.all([
      getBookBanners(),
      getKnownBooks(),
      getNewBooks(),
      getFeaturedBooks(),
      getPopularManga(),
    ]);

  return (
    <BooksView
      banners={banners}
      knownBooks={knownBooks}
      newBooks={newBooks}
      featuredBooks={featuredBooks}
      searchSuggestions={mixBooks(
        [[...newBooks, ...featuredBooks], manga],
        MAX_SEARCH_SUGGESTIONS,
      )}
      heroCtaSlot={<SessionHeroActions section="books" />}
      headerNavSlot={<SessionHeaderNav />}
      finalCtaSlot={<SessionFinalActions section="books" />}
    />
  );
}
