'use client';
import { useQuery } from '@tanstack/react-query';
import { get } from './api';

/** Who lets uploads through: nobody (public at once), our team, or an AI check with our team behind it. */
export type ArtworkCheck = 'AUTO' | 'STAFF' | 'AI';
interface SiteSettings {
  announcement: string | null;
  artworkCheck: ArtworkCheck;
}

export const useSiteSettings = () => useQuery({ queryKey: ['site-settings'], queryFn: () => get<SiteSettings>('/settings'), staleTime: 5 * 60_000 }).data;
/** The same, asked for anew: how uploads are checked may have changed since the page was opened. */
export const useArtworkCheck = (): ArtworkCheck =>
  useQuery({ queryKey: ['site-settings'], queryFn: () => get<SiteSettings>('/settings'), staleTime: 10_000 }).data?.artworkCheck ?? 'AUTO';
