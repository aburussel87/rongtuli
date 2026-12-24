import { SavedList } from '@/features/artworks/saved-list';
import { RequireLogin } from '@/features/auth/require-login';

export default function SavedPage() {
  return (
    <RequireLogin>
      <SavedList />
    </RequireLogin>
  );
}
