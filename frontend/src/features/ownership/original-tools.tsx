'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Download, KeyIcon, Lock } from '@/components/icons';
import { Busy, Modal } from '@/components/ui';
import { AskArtworkKey } from '@/features/keys/ask-artwork-key';
import { useKeyGate } from '@/features/keys/use-key-gate';
import { NeedsArtworkKey, useOriginal } from '@/features/keys/use-original';
import { artworkKeyFile } from '@/features/keys/words';
import { WrittenKeyCard } from '@/features/keys/written-key-card';
import { fileSize } from '@/lib/file-size';
import { useToast } from '@/lib/toast';
import type { AccountKeys } from '@/lib/vault/account-keys';

/** For the owner of a locked original: open it on this device, keep the file, or write its key down again. `children`: more buttons. */
export function OriginalTools({ id, title, children, className = '' }: { id: string; title: string; children?: ReactNode; className?: string }) {
  const toast = useToast();
  const { withKeys, dialog } = useKeyGate();
  const original = useOriginal(id);
  const [keys, setKeys] = useState<AccountKeys | null>(null);
  const [showing, setShowing] = useState<'file' | 'key' | null>(null);
  const [typed, setTyped] = useState('');
  const [url, setUrl] = useState<string | null>(null);
  const file = original.data?.file;
  useEffect(() => {
    if (!file) return;
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);

  const start = (what: 'file' | 'key') =>
    void withKeys((mine) => {
      setKeys(mine);
      original.mutate({ keys: mine }, { onSuccess: () => setShowing(what), onError: (e) => !(e instanceof NeedsArtworkKey) && toast(e.message, { tone: 'bad' }) });
    });
  const asking = !!keys && original.error instanceof NeedsArtworkKey;
  const close = () => {
    setShowing(null);
    setTyped('');
    // The opened file and its key don't stay in memory.
    original.reset();
    setUrl(null);
  };
  const busy = original.isPending && !asking;
  const facts = original.data?.facts;
  return (
    <div className={`flex flex-wrap items-center gap-2 rounded-2xl bg-good-soft/60 p-3 ${className}`}>
      <span className="mr-auto flex min-w-0 items-center gap-2 text-sm font-semibold text-ink-2">
        <Lock size={18} className="shrink-0 text-good" /> You own the original. It is locked with your key.
      </span>
      <button className="btn btn-soft btn-sm" disabled={busy} onClick={() => start('file')}>
        <Busy on={busy}>Open it</Busy>
      </button>
      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => start('key')}>
        <KeyIcon size={16} /> Its key
      </button>
      {children}
      {dialog}
      <AskArtworkKey
        open={asking || (!!keys && !!typed && original.isPending)}
        onClose={close}
        busy={original.isPending}
        error={original.error}
        action="Open the original"
        onKey={(key) => {
          setTyped(key);
          if (keys) original.mutate({ keys, typed: key }, { onSuccess: () => setShowing('file') });
        }}
      />
      <Modal open={showing === 'file' && !!url} onClose={close} title="Your original" wide>
        {url && facts && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={title} className="mx-auto max-h-[60vh] rounded-2xl object-contain" />
            <p className="mt-3 break-words text-sm text-ink-2">
              <b>{facts.name}</b> · {fileSize(facts.size)} · opened on this device, and exactly the file that was locked
            </p>
            <a href={url} download={facts.name} className="btn btn-primary mt-4 w-full">
              <Download size={18} /> Save the file
            </a>
          </>
        )}
      </Modal>
      <Modal open={showing === 'key'} onClose={close} title="The key to your original">
        {original.data && <WrittenKeyCard value={original.data.written} {...artworkKeyFile(title)} done="Done" onDone={close} />}
      </Modal>
    </div>
  );
}
