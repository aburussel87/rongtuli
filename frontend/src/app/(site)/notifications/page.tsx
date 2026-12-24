import { RequireLogin } from '@/features/auth/require-login';
import { NotificationList } from '@/features/notifications/notification-list';

export default function NotificationsPage() {
  return (
    <RequireLogin>
      <NotificationList />
    </RequireLogin>
  );
}
