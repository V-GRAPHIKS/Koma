'use client';

import { MediaImage } from '@/components/shared/media-image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import {
  computeUserInitials,
  ProfileSettingsModal,
} from '@/components/library/profile-settings-modal';
import { FriendActions } from '@/components/profile/friend-actions';
import { InProgressCard } from '@/components/profile/in-progress-card';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  AccountMenu,
  type AccountMenuUser,
} from '@/components/shared/account-menu';
import { EnlargeableAvatar } from '@/components/shared/enlargeable-avatar';
import { KomaLogo } from '@/components/shared/koma-logo';
import { CinemaReveal } from '@/components/shared/motion-primitives';
import { LocaleControls } from '@/components/shared/locale-controls';
import { SkipLink } from '@/components/shared/skip-link';
import type {
  FriendshipStatus,
  PublicUserProfileDTO,
  UserEntryDTO,
  UserProfileStatsDTO,
} from '@/types/media';

interface PublicProfileHeaderProps {
  profile: PublicUserProfileDTO;
  viewerUser: AccountMenuUser | null;
  /** Null hides the friendship buttons: own profile, or it failed to load. */
  friendshipStatus: FriendshipStatus | null;
  featuredPosterUrl?: string | null;
  hasPassword: boolean;
  /** Null when the viewer may not see the library. */
  stats: UserProfileStatsDTO | null;
  /** The latest title in progress of each section that has one. */
  inProgress: UserEntryDTO[];
}

export function PublicProfileHeader({
  profile,
  viewerUser,
  friendshipStatus,
  featuredPosterUrl = null,
  hasPassword,
  stats,
  inProgress,
}: PublicProfileHeaderProps) {
  const router = useRouter();
  const { t, intlLocale } = useI18n();
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopyProfileLink() {
    try {
      const targetUrl = `${window.location.origin}/u/${profile.username}`;
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
      }, 2400);
    } catch {
      // Clipboard API unavailable
    }
  }

  const joinedLabel = new Intl.DateTimeFormat(intlLocale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(profile.createdAt));

  const isOwnProfile =
    viewerUser !== null &&
    viewerUser.username.toLowerCase() === profile.username.toLowerCase();

  const { formats } = t.common;
  const favoriteFormat = stats
    ? [
        { label: formats.movies, count: stats.byType.movie },
        { label: formats.tvPlural, count: stats.byType.tv },
        { label: formats.animePlural, count: stats.byType.anime },
        { label: formats.books, count: stats.byType.book - stats.mangaCount },
        { label: formats.mangaPlural, count: stats.mangaCount },
        { label: formats.games, count: stats.byType.game },
      ].reduce((top, format) => (format.count > top.count ? format : top))
    : null;

  const initials = computeUserInitials(profile.name, profile.username);

  return (
    <div className="min-w-0 space-y-6">
      <SkipLink />
      <header className="velvet-glass sticky top-0 z-30 border-b border-line">
        <div className="mx-auto flex h-16 w-full max-w-[1920px] items-center justify-between gap-1 px-2.5 sm:gap-3 sm:px-6 lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              aria-label="Koma"
              className="group inline-flex h-9 shrink-0 items-center"
            >
              {viewerUser ? (
                <>
                  <span className="inline-flex sm:hidden">
                    <KomaLogo variant="full" size="sm" />
                  </span>
                  <span className="hidden sm:inline-flex">
                    <KomaLogo variant="full" size="md" />
                  </span>
                </>
              ) : (
                <>
                  <span className="inline-flex min-[400px]:hidden">
                    <KomaLogo variant="mark" size="sm" />
                  </span>
                  <span className="hidden min-[400px]:inline-flex sm:hidden">
                    <KomaLogo variant="full" size="sm" />
                  </span>
                  <span className="hidden sm:inline-flex">
                    <KomaLogo variant="full" size="md" />
                  </span>
                </>
              )}
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <LocaleControls />

            <nav className="flex shrink-0 items-center gap-1 text-xs font-semibold sm:gap-2">
              {viewerUser ? (
                <>
                  {isOwnProfile ? null : (
                    <Link
                      href="/library"
                      className="hidden h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 leading-none whitespace-nowrap text-accent-ink shadow-xs transition hover:bg-accent-hover sm:inline-flex"
                    >
                      {t.publicProfile.myLibrary}
                    </Link>
                  )}
                  <AccountMenu user={viewerUser} currentRoute="profile" />
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface px-2 text-xs font-semibold leading-none whitespace-nowrap text-ink shadow-xs transition hover:border-accent-bright/70 hover:bg-elevated sm:px-3"
                  >
                    {t.publicProfile.signIn}
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-accent px-2 leading-none whitespace-nowrap text-accent-ink shadow-xs transition hover:bg-accent-hover sm:px-4"
                  >
                    {t.publicProfile.register}
                  </Link>
                </>
              )}
            </nav>
          </div>
        </div>
      </header>

      <section className="mx-auto w-full max-w-[1920px] px-4 sm:px-6 lg:px-10">
        <CinemaReveal immediate y={12} duration={0.45}>
          <div
            className={`velvet-surface relative flex flex-col justify-end overflow-hidden rounded-3xl border-line-strong p-5 sm:p-8 lg:p-10 dark:border-line-strong ${
              profile.coverUrl ? 'min-h-88 lg:min-h-96' : 'lg:min-h-80'
            }`}
          >
            {/* The user's cover, or a backdrop from Highlight #1 */}
            {profile.coverUrl ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={profile.coverUrl}
                  alt=""
                  style={{ objectPosition: `50% ${profile.coverPosition}%` }}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-canvas/95 via-canvas/70 to-canvas/30 sm:via-canvas/55 sm:to-canvas/5" />
              </div>
            ) : featuredPosterUrl ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden"
              >
                <MediaImage
                  src={featuredPosterUrl}
                  alt=""
                  fill
                  priority
                  sizes="100vw"
                  className="scale-125 object-cover opacity-35 blur-3xl dark:opacity-35"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/80 to-surface/45 dark:from-[#080705] dark:via-[#080705]/70 dark:to-[#080705]/30" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,transparent_25%,var(--bg-surface)_95%)] dark:bg-[radial-gradient(ellipse_at_top_right,transparent_25%,#080705_95%)]" />
              </div>
            ) : (
              <div
                aria-hidden="true"
                className="bg-koma-glow pointer-events-none absolute inset-0 opacity-90"
              />
            )}

            {profile.coverUrl ? null : (
              <div className="bg-koma-grid pointer-events-none absolute inset-0 opacity-40" />
            )}

            <div className="relative flex min-w-0 flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
              <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-end sm:gap-7">
                {/* Editorial Framed Avatar */}
                <div className="relative w-fit shrink-0 rounded-[30px] bg-gradient-to-br from-accent-bright/60 via-gold/40 to-line-strong p-[3px] shadow-xl">
                  {profile.avatarUrl && failedAvatarUrl !== profile.avatarUrl ? (
                    <EnlargeableAvatar
                      src={profile.avatarUrl}
                      name={profile.name}
                      onError={() => setFailedAvatarUrl(profile.avatarUrl)}
                      buttonClassName="rounded-[27px]"
                      imageClassName="h-28 w-28 rounded-[27px] bg-surface object-cover sm:h-36 sm:w-36 xl:h-44 xl:w-44"
                    />
                  ) : (
                    <div className="flex h-28 w-28 items-center justify-center rounded-[27px] bg-surface font-display text-4xl font-extrabold tracking-tight text-accent-bright sm:h-36 sm:w-36 sm:text-5xl xl:h-44 xl:w-44">
                      {initials}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2.5">
                  {profile.isPrivate || isOwnProfile ? (
                  <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-2.5">
                    {profile.isPrivate ? (
                      <span
                        className={`inline-flex h-5 shrink-0 items-center rounded-full border border-accent/35 px-2.5 text-xs font-semibold text-accent-bright ${
                          profile.coverUrl ? 'bg-canvas/85' : 'bg-accent-soft'
                        }`}
                      >
                        {t.publicProfile.privateBadge}
                      </span>
                    ) : null}
                    {isOwnProfile ? (
                      <span
                        className={`inline-flex h-5 shrink-0 items-center rounded-full border border-status-completed/40 px-2.5 text-xs font-semibold leading-none whitespace-nowrap text-status-completed ${
                          profile.coverUrl
                            ? 'bg-canvas/85'
                            : 'bg-status-completed-soft'
                        }`}
                      >
                        {t.publicProfile.yourProfileBadge}
                      </span>
                    ) : null}
                  </div>
                  ) : null}

                  <h1 className="min-w-0 break-words font-display text-4xl font-extrabold leading-none tracking-tight text-ink sm:text-5xl xl:text-6xl">
                    {profile.name}
                  </h1>

                  <p className="break-all text-base font-semibold text-ink sm:text-lg">
                    @{profile.username}
                  </p>

                  {profile.bio && profile.bio.trim().length > 0 ? (
                    <p className="max-w-2xl whitespace-pre-line break-words text-base leading-relaxed text-ink sm:text-lg">
                      {profile.bio}
                    </p>
                  ) : null}

                  <ul className="flex min-w-0 flex-wrap gap-2 pt-1 text-xs text-ink-secondary sm:text-sm">
                    <li className="rounded-full border border-line-strong bg-canvas/70 px-3 py-1.5 backdrop-blur-md">
                      {t.publicProfile.memberSince}{' '}
                      <span className="font-semibold text-ink">
                        {joinedLabel}
                      </span>
                    </li>
                    {favoriteFormat && favoriteFormat.count > 0 ? (
                      <li className="rounded-full border border-line-strong bg-canvas/70 px-3 py-1.5 backdrop-blur-md">
                        {t.publicProfile.favoriteFormat}:{' '}
                        <span className="font-semibold text-ink">
                          {favoriteFormat.label}
                        </span>
                      </li>
                    ) : null}
                  </ul>
                </div>
              </div>

              <div className="flex w-full min-w-0 shrink-0 flex-col gap-3 lg:w-96 xl:w-[30rem]">
              {inProgress.length > 0 ? (
                <InProgressCard entries={inProgress} />
              ) : null}
              <div
                className={`gap-2 sm:gap-2.5 ${
                  isOwnProfile
                    ? 'grid grid-cols-[repeat(2,minmax(0,1fr))] xl:flex xl:justify-end'
                    : 'flex flex-col sm:flex-row sm:items-start lg:justify-end'
                }`}
              >
                {!isOwnProfile && friendshipStatus !== null ? (
                  <FriendActions
                    username={profile.username}
                    initialStatus={friendshipStatus}
                    isSignedIn={viewerUser !== null}
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => void handleCopyProfileLink()}
                  className={`inline-flex h-11 min-w-0 shrink-0 items-center justify-center gap-2 rounded-xl border px-4 text-xs font-semibold leading-none whitespace-nowrap backdrop-blur-md transition ${
                    copied
                      ? 'border-status-completed/55 bg-status-completed-soft text-status-completed'
                      : 'border-line-strong bg-surface text-ink shadow-xs hover:border-accent-bright/70 hover:bg-elevated hover:text-accent-bright dark:bg-surface/90'
                  } ${!isOwnProfile ? 'w-full sm:w-auto' : ''}`}
                >
                  {copied ? (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      fill="none"
                      className="h-3.5 w-3.5 shrink-0"
                    >
                      <path
                        d="M3.5 8.5l3 3 6-6.5"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 16 16"
                      fill="none"
                      className="h-3.5 w-3.5 shrink-0"
                    >
                      <rect
                        x="5.5"
                        y="5.5"
                        width="7.5"
                        height="7.5"
                        rx="1.5"
                        stroke="currentColor"
                        strokeWidth="1.4"
                      />
                      <path
                        d="M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5"
                        stroke="currentColor"
                        strokeWidth="1.4"
                      />
                    </svg>
                  )}
                  <span className="truncate">
                    {copied ? t.publicProfile.copied : t.publicProfile.copyLink}
                  </span>
                </button>

                {isOwnProfile ? (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex h-11 min-w-0 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface px-4 text-xs font-semibold leading-none whitespace-nowrap text-ink shadow-xs transition hover:border-accent-bright/70 hover:bg-elevated"
                  >
                    {t.profileModal.title}
                  </button>
                ) : null}

                {isOwnProfile ? (
                  <Link
                    href="/library?friends=1"
                    className="inline-flex h-11 min-w-0 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface px-4 text-xs font-semibold leading-none whitespace-nowrap text-ink shadow-xs transition hover:border-accent-bright/70 hover:bg-elevated"
                  >
                    {t.friends.title}
                  </Link>
                ) : null}

                {isOwnProfile ? (
                  <Link
                    href="/library"
                    className="inline-flex h-11 min-w-0 shrink-0 items-center justify-center rounded-xl bg-accent px-4 text-xs font-semibold leading-none whitespace-nowrap text-accent-ink shadow-xs transition hover:bg-accent-hover"
                  >
                    <span className="truncate">
                      {t.publicProfile.editOwnLibrary}
                    </span>
                  </Link>
                ) : null}
              </div>
              </div>
            </div>
          </div>
        </CinemaReveal>
      </section>

      {isOwnProfile ? (
        <ProfileSettingsModal
          isOpen={isEditing}
          user={profile}
          hasPassword={hasPassword}
          onClose={() => setIsEditing(false)}
          // The modal refreshes the page, which brings the new profile. A new
          // username also moves the page to another address.
          onUpdated={(updated) => {
            if (updated.username !== profile.username) {
              router.replace(`/u/${updated.username}`);
            }
          }}
        />
      ) : null}
    </div>
  );
}
