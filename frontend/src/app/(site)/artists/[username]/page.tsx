'use client';
import { useParams } from 'next/navigation';
import { ArtistView } from '@/features/artists/artist-view';

export default function ArtistPage() {
  const { username } = useParams<{ username: string }>();
  return <ArtistView username={username} />;
}
