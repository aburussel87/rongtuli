'use client';
import { useParams } from 'next/navigation';
import { ArtworkView } from '@/features/artworks/artwork-view';

export default function ArtworkPage() {
  const { slug } = useParams<{ slug: string }>();
  return <ArtworkView slug={slug} />;
}
