import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { LibraryWorkspace } from '@/components/library/library-workspace';
import { getSessionFromHeaders, userHasCredentialPassword } from '@/lib/auth';
import {
  countLibrary,
  listSavedMedia,
  listUserEntries,
} from '@/lib/entries/entries.service';
import {
  getBookSuggestions,
  getGameSuggestions,
} from '@/lib/entries/section-suggestions';
import {
  LIBRARY_SECTIONS,
  summarizeLibrary,
} from '@/lib/entries/library-sections';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { getSpotlightRecommendations } from '@/lib/showcase/showcase-media';
import { findPublicUserByUsername } from '@/lib/users/profile.service';

export const metadata: Metadata = {
  title: dictionaries.pt.pageTitles.library,
  description: 'Os teus filmes, séries e anime no Koma.',
};

function LibraryLoadingFallback() {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-canvas text-ink">
      <div className="flex h-14 items-center justify-between gap-4 border-b border-line bg-canvas/85 px-4 sm:px-6 lg:h-16 lg:px-8">
        <div className="velvet-shimmer h-7 w-28 rounded-lg" />
        <div className="velvet-shimmer hidden h-11 w-full max-w-xl rounded-full lg:block" />
        <div className="velvet-shimmer h-9 w-24 rounded-xl" />
      </div>
      {LIBRARY_SECTIONS.length > 1 ? (
        <div className="h-12 border-b border-line bg-surface sm:h-14" />
      ) : null}
      <div className="mx-auto flex w-full max-w-[1920px] flex-1">
        <aside className="hidden w-[256px] shrink-0 space-y-5 border-r border-line px-4 py-5 lg:block">
          <div className="velvet-shimmer h-28 rounded-2xl border border-line" />
          <div className="velvet-shimmer h-52 rounded-2xl border border-line" />
          <div className="velvet-shimmer h-40 rounded-2xl border border-line" />
        </aside>

        <div className="min-w-0 flex-1 space-y-4 px-4 pt-4 sm:px-6 lg:space-y-5 lg:px-8 lg:pt-6">
          <div className="velvet-shimmer h-11 rounded-full border border-line lg:hidden" />
          <div className="velvet-shimmer h-14 rounded-2xl border border-line" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="space-y-2">
                <div className="velvet-shimmer aspect-[2/3] rounded-2xl border border-line" />
                <div className="velvet-shimmer h-3.5 w-4/5 rounded-md" />
                <div className="velvet-shimmer h-3 w-3/5 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

type LibrarySearchParams = Promise<{ section?: string | string[] }>;

async function AuthenticatedLibrary({
  searchParams,
}: {
  searchParams: LibrarySearchParams;
}) {
  const session = await getSessionFromHeaders();
  if (!session) {
    redirect('/login');
  }

  const requested = (await searchParams).section;
  const section =
    LIBRARY_SECTIONS.find((candidate) => candidate === requested) ??
    'entertainment';

  const [
    initialData,
    savedMedia,
    countRows,
    hasPassword,
    recommendations,
    profile,
  ] = await Promise.all([
    listUserEntries(session.user.id, {
      section,
      sort: 'updated_at',
      order: 'desc',
      limit: 60,
    }),
    listSavedMedia(session.user.id),
    countLibrary(session.user.id),
    userHasCredentialPassword(session.user.id),
    getSpotlightRecommendations(),
    findPublicUserByUsername(session.user.username),
  ]);

  const { sections, typeCounts } = summarizeLibrary(countRows);

  return (
    <LibraryWorkspace
      user={{
        name: session.user.name,
        username: session.user.username,
        avatarUrl: session.user.avatarUrl,
        coverUrl: profile?.coverUrl ?? null,
        coverPosition: profile?.coverPosition ?? 50,
        isPrivate: profile?.isPrivate ?? false,
        bio: session.user.bio,
      }}
      hasPassword={hasPassword}
      initialEntries={initialData.items}
      initialNextCursor={initialData.nextCursor}
      savedMedia={savedMedia}
      initialSection={section}
      initialSections={sections}
      initialTypeCounts={typeCounts}
      recommendations={recommendations}
      // Not awaited: they come after the page, which works without them.
      bookSuggestions={getBookSuggestions()}
      gameSuggestions={getGameSuggestions()}
    />
  );
}

export default function LibraryPage({
  searchParams,
}: {
  searchParams: LibrarySearchParams;
}) {
  return (
    <Suspense fallback={<LibraryLoadingFallback />}>
      <AuthenticatedLibrary searchParams={searchParams} />
    </Suspense>
  );
}
