import { RequireLogin } from '@/features/auth/require-login';
import { SettingsView } from '@/features/settings/settings-view';

export default function SettingsPage() {
  return (
    <RequireLogin>
      <SettingsView />
    </RequireLogin>
  );
}
