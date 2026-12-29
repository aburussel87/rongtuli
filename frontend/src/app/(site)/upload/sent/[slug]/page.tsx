import type { Metadata } from 'next';
import { SentView } from '@/features/upload/sent/sent-view';

export const metadata: Metadata = { title: 'Your upload', robots: { index: false } };

export default async function SentPage({ params }: { params: Promise<{ slug: string }> }) {
  return <SentView slug={(await params).slug} />;
}
