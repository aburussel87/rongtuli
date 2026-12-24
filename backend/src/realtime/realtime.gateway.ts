import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { isStaff } from '../common/interfaces/auth-user.interface';
import { PrismaService } from '../database/prisma.service';
import { roleRoom, sessionRoom, STAFF_ROOM, userRoom, type PresencePayload, type TypingPayload } from './realtime.types';

const MAX_CONNECTION_MS = 60 * 60_000;
/** A page reload or the hourly reconnect shouldn't flash "offline" to the other person. */
const OFFLINE_GRACE_MS = 8_000;
/** Typing signals from one socket: at most one per conversation per this interval (stops are always sent). */
const TYPING_MIN_GAP_MS = 2_000;
/** Membership answers are cached per socket; leaving a conversation isn't possible, joining is rare. */
const MEMBERSHIP_TTL_MS = 5 * 60_000;
/** Any socket sending more than this many events in 10 s is disconnected. */
const MAX_EVENTS_PER_10S = 40;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SocketState {
  userId: string;
  /** conversationId → the other participants, and when that was looked up. */
  conversations: Map<string, { others: string[]; at: number } | null>;
  lastTyping: Map<string, number>;
  events: number[];
}

/**
 * Mostly push: the server tells tabs what changed. The only things a browser may send are typing
 * signals, which are checked for membership and rate-limited. The gateway also tracks who is
 * online (in memory: fine for one API instance) and tells conversation partners when that changes.
 * CORS, origin checks and buffer limits are configured on the adapter (see realtime.adapter.ts).
 */
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger(RealtimeGateway.name);
  private readonly timers = new Map<string, NodeJS.Timeout>();
  private readonly state = new Map<string, SocketState>();
  /** userId → number of open sockets. */
  private readonly online = new Map<string, number>();
  private readonly lastSeen = new Map<string, Date>();
  private readonly offlineTimers = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly auth: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  async handleConnection(socket: Socket): Promise<void> {
    const ticket = (socket.handshake.auth as { ticket?: unknown } | undefined)?.ticket;
    // Only short-lived "ws" tickets are accepted; a session token is rejected by verifyToken's type check.
    const verified = typeof ticket === 'string' ? await this.auth.verifyToken(ticket, 'ws') : null;
    if (!verified) {
      socket.emit('unauthorized', { message: 'Invalid or expired ticket' });
      socket.disconnect(true);
      return;
    }
    const { authUser } = verified;
    socket.data.userId = authUser.id;
    await socket.join([userRoom(authUser.id), roleRoom(authUser.role), ...(authUser.sessionId ? [sessionRoom(authUser.sessionId)] : [])]);
    if (isStaff(authUser.role)) await socket.join(STAFF_ROOM);
    this.state.set(socket.id, { userId: authUser.id, conversations: new Map(), lastTyping: new Map(), events: [] });

    // Rooms are fixed at connect time, so force a periodic reconnect to pick up any changes.
    this.timers.set(socket.id, setTimeout(() => socket.disconnect(true), MAX_CONNECTION_MS));
    this.cameOnline(authUser.id);
  }

  handleDisconnect(socket: Socket): void {
    const timer = this.timers.get(socket.id);
    if (timer) clearTimeout(timer);
    this.timers.delete(socket.id);
    const st = this.state.get(socket.id);
    this.state.delete(socket.id);
    if (!st) return;

    // Whoever this person was typing to shouldn't see "typing…" linger.
    for (const [conversationId, entry] of st.conversations) {
      if (entry && st.lastTyping.has(conversationId)) this.emitTyping(entry.others, { conversationId, userId: st.userId, typing: false });
    }
    this.wentOffline(st.userId);
  }

  // ───────────── Typing ─────────────

  @SubscribeMessage('typing')
  async onTyping(@ConnectedSocket() socket: Socket, @MessageBody() body: unknown): Promise<void> {
    const st = this.state.get(socket.id);
    if (!st || !this.withinRate(socket, st)) return;
    const { conversationId, typing } = (body ?? {}) as { conversationId?: unknown; typing?: unknown };
    if (typeof conversationId !== 'string' || !UUID_RE.test(conversationId) || typeof typing !== 'boolean') return;

    const now = Date.now();
    if (typing) {
      const last = st.lastTyping.get(conversationId) ?? 0;
      if (now - last < TYPING_MIN_GAP_MS) return;
      st.lastTyping.set(conversationId, now);
    } else {
      if (!st.lastTyping.has(conversationId)) return;
      st.lastTyping.delete(conversationId);
    }

    const others = await this.othersIn(st, conversationId);
    if (others?.length) this.emitTyping(others, { conversationId, userId: st.userId, typing });
  }

  /** Other participants of a conversation the socket's user belongs to, or null if they don't. */
  private async othersIn(st: SocketState, conversationId: string): Promise<string[] | null> {
    const cached = st.conversations.get(conversationId);
    if (cached === null) return null;
    if (cached && Date.now() - cached.at < MEMBERSHIP_TTL_MS) return cached.others;
    const parts = await this.prisma.conversationParticipant.findMany({ where: { conversationId }, select: { userId: true } });
    const ids = parts.map((p) => p.userId);
    const entry = ids.includes(st.userId) ? { others: ids.filter((id) => id !== st.userId), at: Date.now() } : null;
    // Keep the per-socket cache small; a bad actor guessing IDs can't grow it without bound.
    if (st.conversations.size > 200) st.conversations.clear();
    st.conversations.set(conversationId, entry);
    return entry?.others ?? null;
  }

  private emitTyping(userIds: string[], payload: TypingPayload) {
    if (userIds.length) this.server?.to(userIds.map(userRoom)).emit('typing', payload);
  }

  private withinRate(socket: Socket, st: SocketState): boolean {
    const now = Date.now();
    st.events = st.events.filter((t) => now - t < 10_000);
    st.events.push(now);
    if (st.events.length > MAX_EVENTS_PER_10S) {
      this.logger.warn(`Disconnecting a socket of user ${st.userId}: too many events`);
      socket.disconnect(true);
      return false;
    }
    return true;
  }

  // ───────────── Presence ─────────────

  presence(userId: string): { online: boolean; lastSeenAt: string | null } {
    return { online: (this.online.get(userId) ?? 0) > 0, lastSeenAt: this.lastSeen.get(userId)?.toISOString() ?? null };
  }

  private cameOnline(userId: string) {
    const pendingOffline = this.offlineTimers.get(userId);
    if (pendingOffline) {
      // Reconnected within the grace period: partners never saw them leave.
      clearTimeout(pendingOffline);
      this.offlineTimers.delete(userId);
    }
    const before = this.online.get(userId) ?? 0;
    this.online.set(userId, before + 1);
    if (before === 0 && !pendingOffline) void this.broadcastPresence(userId);
  }

  private wentOffline(userId: string) {
    const left = (this.online.get(userId) ?? 1) - 1;
    if (left > 0) {
      this.online.set(userId, left);
      return;
    }
    this.online.delete(userId);
    if (this.offlineTimers.has(userId)) return;
    this.offlineTimers.set(
      userId,
      setTimeout(() => {
        this.offlineTimers.delete(userId);
        if ((this.online.get(userId) ?? 0) > 0) return;
        this.lastSeen.set(userId, new Date());
        if (this.lastSeen.size > 50_000) this.lastSeen.delete(this.lastSeen.keys().next().value as string);
        void this.broadcastPresence(userId);
      }, OFFLINE_GRACE_MS),
    );
  }

  /** Only people who share a conversation with this user learn when they come and go. */
  private async broadcastPresence(userId: string) {
    try {
      const rows = await this.prisma.conversationParticipant.findMany({
        where: { userId: { not: userId }, conversation: { participants: { some: { userId } } } },
        select: { userId: true },
        distinct: ['userId'],
        take: 500,
      });
      if (!rows.length || !this.server) return;
      const payload: PresencePayload = { userId, ...this.presence(userId) };
      this.server.to(rows.map((r) => userRoom(r.userId))).emit('presence', payload);
    } catch (err) {
      this.logger.warn(`presence broadcast failed: ${(err as Error).message}`);
    }
  }

  /** Closes the sockets of devices that were signed out. Their next ticket request is refused. */
  disconnectSessions(sessionIds: string[]): void {
    if (sessionIds.length) this.server?.in(sessionIds.map(sessionRoom)).disconnectSockets(true);
  }

  /** Closes every socket of a user; they reconnect with a fresh ticket and fresh rooms. */
  async disconnectUser(userId: string): Promise<void> {
    if (!this.server) return;
    const sockets = await this.server.in(userRoom(userId)).fetchSockets();
    for (const s of sockets) s.disconnect(true);
    if (sockets.length) this.logger.log(`Closed ${sockets.length} socket(s) for user ${userId}`);
  }
}
