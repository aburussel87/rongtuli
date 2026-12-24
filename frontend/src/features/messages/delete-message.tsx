'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Busy, ErrorBox, Modal } from '@/components/ui';
import { del } from '@/lib/api';
import { markDeletedInCache } from '@/lib/chat-cache';
import type { Message } from '@/lib/types';

/** Asks before deleting my message for everyone. */
export function DeleteMessage({ conversationId, message, onClose, onDeleted }: { conversationId: string; message: Message | null; onClose: () => void; onDeleted: (m: Message) => void }) {
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: (m: Message) => del(`/conversations/${conversationId}/messages/${m.id}`),
    onSuccess: (_, m) => {
      markDeletedInCache(qc, { conversationId, messageId: m.id });
      onDeleted(m);
      onClose();
    },
  });
  return (
    <Modal open={!!message} onClose={onClose} title="Delete message?">
      <p className="text-sm text-muted">It will be removed for everyone in this chat, with its photos and files. They may have seen it already.</p>
      <ErrorBox error={remove.error} />
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" disabled={remove.isPending} onClick={() => message && remove.mutate(message)}>
          <Busy on={remove.isPending}>
            Delete
          </Busy>
        </button>
      </div>
    </Modal>
  );
}
