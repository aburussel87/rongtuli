import { RequireLogin } from '@/features/auth/require-login';
import { JobForm } from '@/features/jobs/job-form';

export default function NewJobPage() {
  return (
    <RequireLogin>
      <JobForm />
    </RequireLogin>
  );
}
