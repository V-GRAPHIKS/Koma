import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PrivateProfileNotice } from '@/components/profile/private-profile-notice';
import { ProfileHighlightsStrip } from '@/components/profile/profile-highlights-strip';
import { ProfileStatsPanel } from '@/components/profile/profile-stats-panel';
import { PublicLibrarySection } from '@/components/profile/public-library-section';
import { PublicProfileHeader } from '@/components/profile/public-profile-header';
import { SKIP_TARGET } from '@/components/shared/skip-target';
import { getSessionFromHeaders, userHasCredentialPassword } from '@/lib/auth';
import {
  countLibrary,
  listUserEntries,
} from '@/lib/entries/entries.service';
import {
  LIBRARY_SECTIONS,
  summarizeLibrary,
} from '@/lib/entries/library-sections';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { getFriendshipStatus } from '@/lib/users/friends.service';
import {
  findPublicUserByUsername,
  getPublicUserProfile,
  getUserProfileStats,
  getUserStatCovers,
  PrivateProfileError,
  UserNotFoundError,
} from '@/lib/users/profile.service';
import { usernameParamSchema } from '@/lib/validation/users';
import type {
  FriendshipStatus,
  PublicProfileResponse,
  PublicUserProfileDTO,
} from '@/types/media';

const FIRST_PAGE = {
  section: 'entertainment',
  sort: 'updated_at',
  order: 'desc',
  limit: 48,
} as const;

/** The header shows the latest title in progress of each one, in this order. */
const IN_PROGRESS_SECTIONS = ['entertainment', 'books', 'games'] as const;

interface PublicProfilePageProps {
  params: Promise<{ username: string }>;
}

function formatProfileMetaDescription(params: {
  totalEntries: number;
  totalEpisodesWatched: number;
  averageScore: number | null;
}): string {
  const entriesPart = `${params.totalEntries} ${
    params.totalEntries === 1 ? 'obra acompanhada' : 'obras acompanhadas'
  }`;
  const episodesPart = `${params.totalEpisodesWatched} ${
    params.totalEpisodesWatched === 1 ? 'episódio' : 'episódios'
  }`;
  const scorePart =
    params.averageScore !== null
      ? ` · nota média ${params.averageScore.toFixed(1)}/10`
      : '';

  return `${entriesPart} · ${episodesPart}${scorePart} no Koma.`;
}

export async function generateMetadata({
  params,
}: PublicProfilePageProps): Promise<Metadata> {
  const { username } = await params;
  const parsedUsername = usernameParamSchema.safeParse(username);

  if (!parsedUsername.success) {
    return {
      title: dictionaries.pt.pageTitles.profileNotFound,
      description: 'Este perfil não foi encontrado no Koma.',
    };
  }

  try {
    const profile = await findPublicUserByUsername(parsedUsername.data);
    if (!profile) {
      return {
        title: dictionaries.pt.pageTitles.profileNotFound,
        description: 'Este perfil não foi encontrado no Koma.',
      };
    }

    const title = `${profile.name} (@${profile.username}) — Koma`;
    if (profile.isPrivate) {
      return {
        title,
        description: 'Este perfil do Koma é privado.',
        robots: { index: false },
      };
    }

    const stats = await getUserProfileStats(profile.id);
    const description = formatProfileMetaDescription(stats);

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'profile',
        username: profile.username,
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
      },
    };
  } catch {
    return {
      title: dictionaries.pt.pageTitles.profile,
      description: 'Biblioteca de filmes, séries e animes.',
    };
  }
}

/** A failure here only hides the buttons: the profile itself still opens. */
async function loadFriendshipStatus(
  viewerId: string | null,
  profileId: string,
): Promise<FriendshipStatus | null> {
  if (viewerId === null) {
    return 'none';
  }
  if (viewerId === profileId) {
    return null;
  }
  try {
    return await getFriendshipStatus(viewerId, profileId);
  } catch (error) {
    console.error(
      '[/u/[username]] Friendship lookup failed:',
      error instanceof Error ? error.message : 'Unknown error',
    );
    return null;
  }
}

function PublicProfileSkeleton() {
  return (
    <div className="flex min-h-screen flex-1 flex-col bg-canvas text-ink">
      <div className="border-b border-line">
        <div className="mx-auto flex h-16 w-full max-w-[1920px] items-center justify-between px-4 sm:px-6 lg:px-10">
          <div className="velvet-shimmer h-7 w-28 rounded-lg" />
          <div className="velvet-shimmer h-9 w-36 rounded-xl" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-[1920px] space-y-6 px-4 py-6 sm:px-6 lg:px-10">
        <div className="velvet-shimmer h-80 rounded-3xl border border-line" />
        <div className="velvet-shimmer h-72 rounded-3xl border border-line" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="velvet-shimmer aspect-[2/3] rounded-2xl border border-line"
            />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <div className="velvet-shimmer aspect-[2/3] rounded-2xl border border-line" />
              <div className="velvet-shimmer h-3.5 w-4/5 rounded-md" />
              <div className="velvet-shimmer h-3 w-3/5 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

async function PublicProfileContent({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const parsedUsername = usernameParamSchema.safeParse(username);

  if (!parsedUsername.success) {
    notFound();
  }

  const session = await getSessionFromHeaders();
  const viewerId = session?.user.id ?? null;
  let profile: PublicUserProfileDTO;
  /** Null when the profile is private and the viewer is not a friend. */
  let library: PublicProfileResponse | null = null;

  try {
    library = await getPublicUserProfile(
      parsedUsername.data,
      FIRST_PAGE,
      viewerId,
    );
    profile = library.profile;
  } catch (error) {
    if (error instanceof UserNotFoundError) {
      notFound();
    }
    if (!(error instanceof PrivateProfileError)) {
      throw error;
    }
    profile = error.profile;
  }

  const { sections } = summarizeLibrary(
    library ? await countLibrary(profile.id) : [],
  );
  // Opens on the first section with titles, not on an empty one.
  const initialSection =
    LIBRARY_SECTIONS.find((key) => sections[key].statusCounts.all > 0) ??
    FIRST_PAGE.section;
  if (library && initialSection !== FIRST_PAGE.section) {
    library = {
      ...library,
      entries: await listUserEntries(profile.id, {
        ...FIRST_PAGE,
        section: initialSection,
      }),
    };
  }

  const [friendshipStatus, hasPassword, covers, inProgress] = await Promise.all([
    loadFriendshipStatus(viewerId, profile.id),
    viewerId === profile.id ? userHasCredentialPassword(viewerId) : false,
    library ? getUserStatCovers(profile.id) : null,
    library
      ? Promise.all(
          IN_PROGRESS_SECTIONS.map((section) =>
            listUserEntries(profile.id, {
              section,
              status: 'watching',
              sort: 'updated_at',
              order: 'desc',
              limit: 1,
            }),
          ),
        ).then((lists) => lists.flatMap(({ items }) => items))
      : [],
  ]);

  return (
    <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col overflow-x-clip bg-canvas pb-16 text-ink">
      <PublicProfileHeader
        profile={profile}
        viewerUser={
          session
            ? {
                name: session.user.name,
                username: session.user.username,
                avatarUrl: session.user.avatarUrl,
                isPrivate: session.user.isPrivate,
              }
            : null
        }
        friendshipStatus={friendshipStatus}
        featuredPosterUrl={library?.highlights[0]?.media.posterUrl ?? null}
        hasPassword={hasPassword}
        stats={library?.stats ?? null}
        inProgress={inProgress}
      />

      <main
        {...SKIP_TARGET}
        className="mx-auto mt-6 flex w-full min-w-0 max-w-[1920px] flex-1 flex-col gap-6 px-4 sm:px-6 lg:px-10 scroll-mt-16 outline-none"
      >
        {library && covers ? (
          <>
            <ProfileStatsPanel stats={library.stats} covers={covers} />
            <ProfileHighlightsStrip
              highlights={library.highlights}
              isOwnProfile={viewerId === profile.id}
            />
            <PublicLibrarySection
              username={profile.username}
              stats={library.stats}
              sections={sections}
              initialSection={initialSection}
              initialEntries={library.entries.items}
              initialNextCursor={library.entries.nextCursor}
            />
          </>
        ) : (
          <PrivateProfileNotice />
        )}
      </main>
    </div>
  );
}

export default function PublicProfilePage({ params }: PublicProfilePageProps) {
  return (
    <Suspense fallback={<PublicProfileSkeleton />}>
      <PublicProfileContent params={params} />
    </Suspense>
  );
}
