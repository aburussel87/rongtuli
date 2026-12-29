'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { markPrinted, wasPrinted } from './printed';
import './receipts.css';

const SOUND = new URL('../../content/printer.wav', import.meta.url).href;

/** The first time on this device the paper comes out of a printer, with its sound. After that it is just there. */
export function ReceiptPrinter({ id, children }: { id: string; children: ReactNode }) {
  const [printing, setPrinting] = useState(false);
  const sound = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    // Not in the first render: the server doesn't know what this browser printed.
    if (wasPrinted(id) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setPrinting(true);
    sound.current = new Audio(SOUND);
    sound.current.volume = 0.5;
    // Browsers stay silent until somebody has clicked something on the page.
    sound.current.play().catch(() => {});
    return () => sound.current?.pause();
  }, [id]);
  return (
    <div className="receipt-printer" data-printing={printing || undefined}>
      <div aria-hidden className="receipt-machine">
        <span className="receipt-light" />
        <span className="receipt-slot" />
      </div>
      <div className="receipt-feed">
        <div
          className="receipt-out"
          onAnimationEnd={(e) => {
            if (e.target !== e.currentTarget) return;
            markPrinted(id);
            setPrinting(false);
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
