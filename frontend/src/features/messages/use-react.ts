'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, del } from '@/lib/api';
import { useMe } from '@/lib/auth';
import { setReactionInCache } from '@/lib/chat-cache';
import { useToast } from '@/lib/toast';

/** Sets my reaction, or takes it back with null. Shown at once. */
export function useReact(conversationId: string) {
  const qc = useQueryClient();
  const { me } = useMe();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ messageId, emoji }: { messageId: string; emoji: string | null }) => {
      const path = `/conversations/${conversationId}/messages/${messageId}/reaction`;
      return emoji ? api(path, { method: 'PUT', body: { emoji } }) : del(path);
    },
    onMutate: ({ messageId, emoji }) => {
      if (me) setReactionInCache(qc, { conversationId, messageId, userId: me.id, emoji });
    },
    onError: (e) => {
      toast((e as Error).message, { tone: 'bad' });
      void qc.invalidateQueries({ queryKey: ['thread', conversationId] });
    },
  });
}
