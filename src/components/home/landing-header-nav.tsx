'use client';

import Link from 'next/link';
import { useI18n } from '@/components/providers/preferences-provider';
import {
  AccountMenu,
  type AccountMenuUser,
} from '@/components/shared/account-menu';

interface LandingHeaderNavProps {
  user: AccountMenuUser | null;
}

export function LandingHeaderNav({ user }: LandingHeaderNavProps) {
  const { t } = useI18n();

  if (user) {
    // On tablets the search shares this row: the account menu has the library.
    return (
      <nav className="flex shrink-0 items-center gap-1.5 text-xs font-semibold sm:gap-2">
        <Link
          href="/library"
          className="hidden h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-3.5 leading-none whitespace-nowrap text-accent-ink shadow-xs transition hover:bg-accent-hover active:scale-[0.985] sm:inline-flex md:hidden lg:inline-flex"
        >
          {t.landing.navOpenLibrary}
        </Link>
        <AccountMenu user={user} currentRoute="home" />
      </nav>
    );
  }

  return (
    <nav className="flex shrink-0 items-center gap-1 text-xs font-semibold sm:gap-2">
      <Link
        href="/login"
        className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface px-2 text-xs font-semibold leading-none whitespace-nowrap text-ink shadow-xs transition hover:border-accent-bright/70 hover:bg-elevated sm:px-3"
      >
        {t.landing.navSignIn}
      </Link>
      <Link
        href="/register"
        className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-2 leading-none whitespace-nowrap text-accent-ink shadow-xs transition hover:bg-accent-hover active:scale-[0.985] sm:px-3.5"
      >
        {t.landing.navRegister}
      </Link>
    </nav>
  );
}
