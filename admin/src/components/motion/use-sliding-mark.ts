/* Copied from frontend/src/components/motion/use-sliding-mark.ts by scripts/sync-shared.ts. Edit it there. */
'use client';
import { useLayoutEffect, useState } from 'react';

/**
 * One highlight that glides to the selected item instead of jumping. Put the ref on the (relative)
 * container, `data-on` on the selected item and a `<span className="mark" />` first inside.
 * Until it has been measured the container has no `data-mark`, so items need a look without it.
 */
export function useSlidingMark<T extends HTMLElement>(selected: string | undefined) {
  // State, not a plain ref: the container may only appear later, after a login check.
  const [box, setBox] = useState<T | null>(null);
  useLayoutEffect(() => {
    if (!box) return;
    const place = () => {
      const on = box.querySelector<HTMLElement>('[data-on]');
      if (!on || !on.offsetWidth) return void delete box.dataset.mark;
      let [x, y] = [0, 0];
      for (let el: HTMLElement | null = on; el && el !== box; el = el.offsetParent as HTMLElement | null) {
        x += el.offsetLeft;
        y += el.offsetTop;
      }
      box.style.setProperty('--mark-x', `${x}px`);
      box.style.setProperty('--mark-y', `${y}px`);
      box.style.setProperty('--mark-w', `${on.offsetWidth}px`);
      box.style.setProperty('--mark-h', `${on.offsetHeight}px`);
      box.dataset.mark = 'on';
    };
    place();
    // Fonts arriving, names folding away on phones, a badge appearing.
    const sizes = new ResizeObserver(place);
    sizes.observe(box);
    for (const item of box.querySelectorAll('a, button')) sizes.observe(item);
    return () => sizes.disconnect();
  }, [box, selected]);
  return setBox;
}
