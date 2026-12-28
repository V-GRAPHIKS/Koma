import type { Metadata } from 'next';
import { BooksView } from '@/components/books/books-view';
import { SessionHeroActions } from '@/components/home/session-hero-actions';
import { SessionHeaderNav } from '@/components/home/session-header-nav';
import { getBookBanners } from '@/lib/books/banner-books';
import { getFeaturedBooks, getNewBooks } from '@/lib/books/featured-books';
import { dictionaries } from '@/lib/i18n/dictionaries';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.books,
  description:
    'Os livros acabados de sair e os mais procurados da semana, numa estante que podes abrir.',
};

export default async function BooksPage() {
  const [banners, newBooks, featuredBooks] = await Promise.all([
    getBookBanners(),
    getNewBooks(),
    getFeaturedBooks(),
  ]);

  return (
    <BooksView
      banners={banners}
      newBooks={newBooks}
      featuredBooks={featuredBooks}
      heroCtaSlot={<SessionHeroActions section="books" />}
      headerNavSlot={<SessionHeaderNav />}
    />
  );
}
