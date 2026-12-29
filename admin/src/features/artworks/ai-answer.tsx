'use client';
import { useMutation } from '@tanstack/react-query';
import { Busy, ErrorBox } from '@/components/ui';
import { post } from '@/lib/api';
import type { Art } from './types';

/** How likely the AI finds the artwork AI-generated. A hint for the person who decides. */
export function AiAnswer({ art }: { art: Art }) {
  const ask = useMutation({ mutationFn: () => post<{ aiPercent: number }>(`/admin/artworks/${art.id}/ai-check`) });
  const percent = ask.data?.aiPercent ?? art.aiPercent;
  return (
    <div className="mt-2 rounded-2xl bg-surface-2 px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 flex-1">
          {percent === null ? (
            'The AI hasn’t given an answer about these pictures.'
          ) : (
            <>
              <b>{percent}% likely AI-generated</b>, says the AI. It can be wrong, so look for yourself.
            </>
          )}
        </p>
        <button type="button" className="btn btn-ghost btn-sm" disabled={ask.isPending} onClick={() => ask.mutate()}>
          <Busy on={ask.isPending}>{percent === null ? 'Ask the AI' : 'Ask again'}</Busy>
        </button>
      </div>
      {percent !== null && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className={`h-full rounded-full transition-[width] ${percent >= 50 ? 'bg-bad' : 'bg-good'}`} style={{ width: `${Math.max(2, percent)}%` }} />
        </div>
      )}
      <ErrorBox error={ask.error} />
    </div>
  );
}
