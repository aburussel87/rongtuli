'use client';
import { useState } from 'react';
import { Copy, Download, KeyIcon } from '@/components/icons';
import { useToast } from '@/lib/toast';

/** A key to write down: shown in groups, to copy or keep as a file. `onDone` asks for a promise that it is saved. */
export function WrittenKeyCard({ value, fileName, about, done, onDone }: { value: string; fileName: string; about: string; done: string; onDone: () => void }) {
  const toast = useToast();
  const [saved, setSaved] = useState(false);
  const copy = () => navigator.clipboard.writeText(value).then(() => toast('Copied', { tone: 'good' }), () => toast('Copying didn’t work. Select the key and copy it yourself.', { tone: 'bad' }));
  const download = () => {
    const url = URL.createObjectURL(new Blob([`${about}\n\n${value}\n\nKeep this somewhere safe. Tulio can’t give it to you again, and nobody from Tulio will ask for it.\n`], { type: 'text/plain' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };
  const [kind, ...groups] = value.split('-');
  return (
    <>
      <div className="written-key rounded-2xl p-4">
        <p className="flex items-center gap-2 text-xs font-bold text-primary">
          <KeyIcon size={18} /> {kind}
        </p>
        <p className="mt-2 grid select-all grid-cols-3 gap-x-2 gap-y-1.5 text-center font-mono text-base font-bold tracking-wider sm:text-lg" aria-label={value}>
          {groups.map((g, i) => (
            <span key={i} style={{ animationDelay: `${i * 70}ms` }}>
              {g}
            </span>
          ))}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-soft btn-sm" onClick={copy}>
          <Copy size={16} /> Copy
        </button>
        <button type="button" className="btn btn-soft btn-sm" onClick={download}>
          <Download size={16} /> Save as a file
        </button>
      </div>
      <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-primary" checked={saved} onChange={(e) => setSaved(e.target.checked)} />I saved it somewhere safe
      </label>
      <button type="button" className="btn btn-primary mt-4 w-full" disabled={!saved} onClick={onDone}>
        {done}
      </button>
    </>
  );
}
