'use client';
import { useEffect, useState } from 'react';

/**
 * The part of the screen the on-screen keyboard leaves free, for a full-screen phone layout.
 * iOS doesn't shrink the page for the keyboard: without this it pushes the chat's header away.
 */
export function useVisibleArea(): { top: number; height: number } | undefined {
  const [area, setArea] = useState<{ top: number; height: number }>();
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    // Zoomed in by hand: the layout shouldn't follow.
    const update = () => v.scale < 1.01 && setArea({ top: v.offsetTop, height: v.height });
    update();
    v.addEventListener('resize', update);
    v.addEventListener('scroll', update);
    return () => {
      v.removeEventListener('resize', update);
      v.removeEventListener('scroll', update);
    };
  }, []);
  return area;
}
