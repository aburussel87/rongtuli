import { Download, FileIcon } from '@/components/icons';
import { attachmentUrl, fileSize, photoSrc } from '@/lib/chat-message';
import type { MessageAttachment } from '@/lib/types';

/** Photos (tap to open) and files (tap to download) inside a message bubble. */
export function BubbleFiles({ conversationId, items, mine, sending, onOpenPhoto }: {
  conversationId: string;
  items: MessageAttachment[];
  mine: boolean;
  sending: boolean;
  onOpenPhoto: (photos: MessageAttachment[], index: number) => void;
}) {
  const photos = items.filter((a) => a.kind === 'IMAGE');
  const files = items.filter((a) => a.kind === 'FILE');
  const many = photos.length > 1;
  return (
    <>
      {photos.length > 0 && (
        <div className={`grid gap-0.5 ${many ? 'grid-cols-2' : ''}`}>
          {photos.map((a, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onOpenPhoto(photos, i)}
              aria-label={`Open photo ${a.name}`}
              className={`block w-full overflow-hidden bg-surface-2 ${many ? 'aspect-square' : 'max-h-96'} ${many && photos.length % 2 && i === photos.length - 1 ? 'col-span-2 aspect-[2/1]' : ''}`}
              // One photo keeps its shape (tall ones are capped) and has its space before it loads.
              style={many || !a.width ? undefined : { aspectRatio: `${a.width} / ${Math.min(a.height ?? a.width, a.width * 1.25)}` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoSrc(conversationId, a)} alt={a.name} loading="lazy" draggable={false} className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
      {files.map((a, i) => {
        const body = (
          <>
            <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${mine ? 'bg-white/15' : 'bg-primary-soft text-primary'}`}>
              <FileIcon size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{a.name}</span>
              <span className={`block text-[11px] ${mine ? 'text-white/70' : 'text-muted'}`}>{fileSize(a.size)}</span>
            </span>
            {!sending && <Download size={16} className="shrink-0 opacity-70" />}
          </>
        );
        const look = 'flex items-center gap-3 px-3.5 py-2.5';
        if (sending) {
          return (
            <span key={i} className={look}>
              {body}
            </span>
          );
        }
        return (
          <a key={i} href={attachmentUrl(conversationId, a.id)} download={a.name} draggable={false} className={`${look} ${mine ? 'hover:bg-white/10' : 'hover:bg-surface'}`}>
            {body}
          </a>
        );
      })}
    </>
  );
}
