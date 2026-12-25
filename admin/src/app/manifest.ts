import type { MetadataRoute } from 'next';

// Lets staff add the panel to an iPhone/iPad Home Screen, which iOS requires for push alerts.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Tulio admin',
    short_name: 'Tulio admin',
    start_url: '/',
    display: 'standalone',
    background_color: '#f6f5fb',
    theme_color: '#f6f5fb',
    icons: [{ src: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  };
}
