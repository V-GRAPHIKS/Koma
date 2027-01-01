import { useSyncExternalStore } from 'react';
import type { AccountMenuUser } from '@/components/shared/account-menu';

/** Null is a visitor; undefined is not known yet. */
type LastUser = AccountMenuUser | null | undefined;

// Only written in the browser, so it is never shared between people.
let lastUser: LastUser;

/** Keeps who is signed in, to show while the next page checks the session. */
export function rememberUser(user: AccountMenuUser | null): void {
  lastUser = user;
}

/** After signing out: the next page waits for its own answer. */
export function forgetUser(): void {
  lastUser = undefined;
}

const subscribe = () => () => {};

export function useLastUser(): LastUser {
  return useSyncExternalStore(
    subscribe,
    () => lastUser,
    () => undefined,
  );
}
