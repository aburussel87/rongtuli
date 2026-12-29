export interface Art {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  medium: string;
  status: 'DRAFT' | 'PENDING' | 'PUBLISHED' | 'REMOVED';
  madeHow: string;
  aiGenerated: boolean;
  isMature: boolean;
  priceFromCents: number | null;
  createdAt: string;
  submittedAt: string | null;
  /** While it waits: who has it. */
  waitingFor: 'STAFF' | 'AI' | null;
  /** How likely the AI finds it AI-generated. Null: no answer. */
  aiPercent: number | null;
  /** Why it was turned down before. */
  reviewNote: string | null;
  artist: { id: string; username: string; displayName: string };
  images: { id: string; url: string; width: number; height: number }[];
  _count: { likes: number; comments: number };
}

/** The two kinds of art, and digital art made by AI. */
export const kindOf = (a: Pick<Art, 'madeHow' | 'aiGenerated'>) => (a.madeHow === 'BY_HAND' ? 'hard copy' : a.aiGenerated ? 'digital, AI-generated' : 'digital');
