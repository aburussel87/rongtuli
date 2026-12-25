'use client';
import { useLogout, useMe } from '@/lib/auth';
import { AccountMenu } from './account-menu';

/** Profile, settings and log out only: everything else is in the left navbar. */
export function UserMenu() {
  const { me } = useMe();
  const logout = useLogout();
  if (!me) return null;
  return (
    <AccountMenu
      me={me}
      onLogout={logout}
      links={[
        { href: `/@${me.username}`, label: 'My profile' },
        { href: '/settings', label: 'Settings' },
      ]}
    />
  );
}
