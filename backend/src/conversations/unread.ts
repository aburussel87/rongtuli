import type { PrismaService } from '../database/prisma.service';

/** Conversations with something new for this person, and how many messages. Used by the inbox and the Messages badge. */
export async function unreadByConversation(prisma: PrismaService, userId: string): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<{ id: string; n: number }[]>`
    SELECT p."conversation_id" AS id, count(*)::int AS n
    FROM "conversation_participants" p
    JOIN "messages" m ON m."conversation_id" = p."conversation_id"
      AND (p."last_read_at" IS NULL OR m."created_at" > p."last_read_at")
      AND m."sender_id" IS DISTINCT FROM p."user_id"
    WHERE p."user_id" = ${userId}::uuid
    GROUP BY 1`;
  return new Map(rows.map((r) => [r.id, r.n]));
}
