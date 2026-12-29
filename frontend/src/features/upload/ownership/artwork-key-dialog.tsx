'use client';
import { Modal } from '@/components/ui';
import { artworkKeyFile } from '@/features/keys/words';
import { WrittenKeyCard } from '@/features/keys/written-key-card';
import type { UploadState } from '../use-upload-form';

/** The key of the original that was just locked. */
export function ArtworkKeyDialog({ upload }: { upload: UploadState }) {
  const { artworkKey, keySaved, form, busy } = upload;
  return (
    // Shown when the rest is done, or when it went wrong after the original was stored.
    <Modal open={!!artworkKey && (!!artworkKey.next || !busy)} onClose={keySaved} title="The key to your original">
      <p className="mb-3 text-sm text-ink-2">
        This key opens the full-size file of “{form.title}”. Tulio keeps only a fingerprint of it, so <b>we can’t send it again</b>. When you transfer the artwork, this key stops working and the new owner gets their own.
      </p>
      {artworkKey && <WrittenKeyCard value={artworkKey.written} {...artworkKeyFile(form.title)} done="Continue" onDone={keySaved} />}
    </Modal>
  );
}
