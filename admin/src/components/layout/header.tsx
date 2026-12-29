'use client';
import { NotifyMe } from '@/components/notify-me';
import { useLogout, type Staff } from '@/lib/auth';
import { useDashboard } from '@/lib/use-dashboard';
import { AccountMenu } from './account-menu';
import { Drawer } from './drawer';
import { Logo } from './logo';
import { SideFoot } from './side-foot';
import { SideNav } from './side-nav';

const ACCOUNT_LINKS = [
  { href: '/profile', label: 'My profile' },
  { href: '/profile#appearance', label: 'Appearance' },
];

export function Header({ me }: { me: Staff }) {
  const logout = useLogout();
  const numbers = useDashboard().data;
  const waiting = numbers ? numbers.openReports + numbers.openDisputes + numbers.adsToReview + numbers.artToCheck : 0;
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-page/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center gap-3 px-4 sm:px-6">
        <Drawer count={waiting}>
          {(open, close) => (
            <>
              <SideNav onNavigate={close} className={open ? 'deal-in' : ''} />
              <SideFoot />
            </>
          )}
        </Drawer>
        <Logo className="shrink-0" />
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <NotifyMe me={me} />
          <AccountMenu me={me} links={ACCOUNT_LINKS} onLogout={() => void logout()} />
        </div>
      </div>
    </header>
  );
}
