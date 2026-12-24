'use client';
import { useState } from 'react';
import { Download, FileIcon } from '@/components/icons';
import { Modal } from '@/components/ui';
import { attachmentUrl, fileSize } from '@/lib/chat-message';
import type { MessageAttachment } from '@/lib/types';

/** Photos (tap to enlarge) and files (tap to download) in a message. */
export function MessageAttachments({ conversationId, items }: { conversationId: string; items: MessageAttachment[] }) {
  const [open, setOpen] = useState<MessageAttachment | null>(null);
  const photos = items.filter((a) => a.kind === 'IMAGE');
  const files = items.filter((a) => a.kind === 'FILE');
  const single = photos.length === 1;
  return (
    <>
      {photos.length > 0 && (
        <div className={single ? '' : 'grid w-64 max-w-full grid-cols-2 gap-1'}>
          {photos.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setOpen(a)}
              aria-label={`Open photo ${a.name}`}
              className="block max-w-full overflow-hidden rounded-2xl bg-surface-2"
              // The space is reserved from the known size, so the chat doesn't jump as photos load.
              style={single ? { width: Math.min(a.width ?? 260, 260), aspectRatio: `${a.width ?? 1} / ${Math.min(a.height ?? 1, (a.width ?? 1) * 1.5)}` } : { aspectRatio: '1' }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={attachmentUrl(conversationId, a.id)} alt={a.name} loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {files.map((a) => (
        <a
          key={a.id}
          href={attachmentUrl(conversationId, a.id)}
          download={a.name}
          className="flex w-64 max-w-full items-center gap-3 rounded-2xl bg-surface px-3 py-2.5 text-ink shadow-[var(--shadow-soft)] hover:bg-surface-2"
        >
          <span className="shrink-0 text-primary">
            <FileIcon size={24} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{a.name}</span>
            <span className="text-xs text-muted">{fileSize(a.size)}</span>
          </span>
          <Download size={18} />
        </a>
      ))}
      <Modal open={!!open} onClose={() => setOpen(null)} title="Photo" wide>
        {open && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={attachmentUrl(conversationId, open.id)} alt={open.name} className="mx-auto max-h-[70vh] rounded-xl object-contain" />
            <a href={attachmentUrl(conversationId, open.id)} download={open.name} className="btn btn-soft btn-sm mt-4">
              <Download size={16} /> Download
            </a>
          </>
        )}
      </Modal>
    </>
  );
}
