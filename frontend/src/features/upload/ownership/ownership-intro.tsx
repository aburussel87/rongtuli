'use client';
import Link from 'next/link';
import { Brush, Eye, KeyIcon, Lock, Reply } from '@/components/icons';
import { PaintSteps } from '@/components/paint-steps';
import { Modal } from '@/components/ui';
import type { UploadState } from '../use-upload-form';

const STEPS = [
  { Icon: Lock, title: 'Your original is locked on your device', text: 'We store the full-size file locked. Without its key nobody can open it, not even Tulio.' },
  { Icon: Eye, title: 'Visitors see a small copy', text: 'At most 1200 px, with a watermark all over it.' },
  { Icon: KeyIcon, title: 'You get the key', text: 'We show it once and keep only a fingerprint. Write it down.' },
  { Icon: Reply, title: 'Selling it means a new owner', text: 'A buyer pays Tulio first. Then you transfer the artwork: your key stops working, they get a new one, and you get your money.' },
];

/** Pops up when an artist starts uploading digital work: what owning it means here. */
export function OwnershipIntro({ upload }: { upload: UploadState }) {
  const { explaining, setExplaining, keyGate, artworkFile, existing } = upload;
  return (
    <Modal open={explaining} onClose={() => setExplaining(false)} title="How owning digital art works" wide>
      <PaintSteps steps={STEPS} />
      <p className="mt-4 rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
        <b>Lose the artwork key and your recovery key, and the original is lost.</b> Nobody can open it for you. Also, someone who had the file before may have kept a copy.{' '}
        <Link href="/learn/ownership" target="_blank" className="link">
          Learn more
        </Link>
      </p>
      <button
        type="button"
        className="btn btn-primary mt-5 w-full"
        onClick={() => {
          setExplaining(false);
          // The recovery key now, not at the end when everybody is in a hurry to publish.
          if (!artworkFile && !existing.data) void keyGate.withKeys(() => undefined);
        }}
      >
        <Brush size={18} /> I understand
      </button>
    </Modal>
  );
}
