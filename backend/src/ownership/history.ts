import type { Prisma } from '@prisma/client';

export const person = { select: { id: true, username: true, displayName: true, avatarUrl: true } } as const;

export const recordSelect = {
  number: true,
  event: true,
  statement: true,
  signature: true,
  acceptStatement: true,
  acceptSignature: true,
  createdAt: true,
  from: person,
  to: person,
  signerKey: { select: { publicEd: true } },
  acceptKey: { select: { publicEd: true } },
} satisfies Prisma.OwnershipRecordSelect;

type Row = Prisma.OwnershipRecordGetPayload<{ select: typeof recordSelect }>;

/** A record with what a device needs to check it by itself. */
export const toRecord = ({ signerKey, acceptKey, ...r }: Row) => ({ ...r, signerEd: signerKey?.publicEd ?? null, acceptEd: acceptKey?.publicEd ?? null });
