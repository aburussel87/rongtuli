import type { Point } from './types';

const inBangladesh = (p: Point) => p.lat >= 20.3 && p.lat <= 26.8 && p.lng >= 87.9 && p.lng <= 92.8;

/** Where this device is. The browser asks first. The error says what to do instead. */
export const myLocation = () =>
  new Promise<Point>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Your browser can’t share its location. Move the map instead.'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const at = { lat: coords.latitude, lng: coords.longitude };
        if (inBangladesh(at)) resolve(at);
        else reject(new Error('Your location seems to be outside Bangladesh. Move the map to the address.'));
      },
      (e) => reject(new Error(e.code === e.PERMISSION_DENIED ? 'Location is blocked. Allow it in your browser, or move the map yourself.' : 'Your location wasn’t found. Move the map to the address.')),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  });
