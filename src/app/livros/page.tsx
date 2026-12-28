import type { Metadata } from 'next';
import { BooksView } from '@/components/books/books-view';
import { SessionHeaderNav } from '@/components/home/session-header-nav';
import { getFeaturedBooks, getNewBooks } from '@/lib/books/featured-books';
import { dictionaries } from '@/lib/i18n/dictionaries';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.books,
  description:
    'Os livros acabados de sair e os mais procurados da semana, numa estante que podes abrir.',
};

export default async function BooksPage() {
  const [newBooks, featuredBooks] = await Promise.all([
    getNewBooks(),
    getFeaturedBooks(),
  ]);

  return (
    <BooksView
      newBooks={newBooks}
      featuredBooks={featuredBooks}
      headerNavSlot={<SessionHeaderNav />}
    />
  );
}
