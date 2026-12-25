import type { Metadata } from 'next';
import { JobView } from '@/features/jobs/job-view';
import { apiGet, clip } from '@/lib/seo';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const job = await apiGet<{ title: string; description: string }>(`/jobs/${encodeURIComponent(id)}`);
  return job ? { title: job.title, description: clip(job.description), alternates: { canonical: `/jobs/${id}` } } : { title: 'Job' };
}

export default async function JobPage({ params }: Props) {
  return <JobView id={(await params).id} />;
}
