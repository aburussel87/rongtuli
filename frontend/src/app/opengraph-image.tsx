import { ImageResponse } from 'next/og';
import { BRAND_MARK_DATA_URI, SITE_DESCRIPTION, SITE_TAGLINE } from '@/lib/seo';

// The default link-preview card (Facebook, WhatsApp, Slack, X, Discord, …).
export const alt = 'Rongtuli: a home for independent artists';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: 'linear-gradient(135deg, #f4f2ff 0%, #e9e6fb 55%, #fde9df 100%)',
          color: '#1b1a2e',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BRAND_MARK_DATA_URI} width={120} height={120} alt="" />
          <div style={{ fontSize: 88, fontWeight: 800, letterSpacing: -3 }}>rongtuli</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 60, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1.1 }}>{SITE_TAGLINE}</div>
          <div style={{ fontSize: 30, color: '#4a4866', lineHeight: 1.35, maxWidth: 980 }}>{SITE_DESCRIPTION}</div>
        </div>
        <div style={{ display: 'flex', height: 14, borderRadius: 7, background: 'linear-gradient(90deg, #f6c445, #ef6a3a, #e5578f)' }} />
      </div>
    ),
    size,
  );
}
