import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { cert, deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import type { EnvironmentVariables } from '../config/env.validation';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { PrismaService } from '../database/prisma.service';
import { STAFF_ALERTS, type PushContent, type PushKind, type StaffAlert } from './push.types';

/** A member keeps at most this many devices; the least recently seen are dropped. */
const MAX_DEVICES = 10;
/** A chat burst counts as one notification ("3 new messages") until it goes quiet this long. */
const CHAT_BURST_MS = 10 * 60_000;
/** FCM errors that mean the token is dead and should be forgotten. */
const DEAD_TOKEN = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);

const KIND_COLUMN = { messages: 'pushMessages', orders: 'pushOrders', social: 'pushSocial' } as const;

/**
 * Phone and browser push notifications through Firebase Cloud Messaging. Off until
 * FIREBASE_SERVICE_ACCOUNT is set. Pushes are best-effort: they never fail the action that caused them.
 *
 * A push goes to every device: browsers and the phone apps. It shows only when Tulio isn't open in
 * front on that device; an open tab or app already shows the live pop-up instead.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private readonly site: string;
  private readonly adminPanel: string;
  private readonly staffBursts = new Map<string, { count: number; at: number }>();
  private app: App | null = null;
  private messaging: Messaging | null = null;
  private readonly chatBursts = new Map<string, { count: number; at: number }>();

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.site = config.get('PUBLIC_SITE_URL', { infer: true }).replace(/\/+$/, '');
    this.adminPanel = config.get('ADMIN_PANEL_URL', { infer: true }).replace(/\/+$/, '');
    const raw = config.get('FIREBASE_SERVICE_ACCOUNT', { infer: true });
    if (!raw) return;
    try {
      // Accept the JSON file's contents as-is, or base64 of it (easier to paste into some hosts).
      const json = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
      const account = JSON.parse(json) as { project_id: string; client_email: string; private_key: string };
      this.app = initializeApp(
        { credential: cert({ projectId: account.project_id, clientEmail: account.client_email, privateKey: account.private_key }) },
        'tulio-push',
      );
      this.messaging = getMessaging(this.app);
      this.logger.log(`Push notifications on (Firebase project ${account.project_id})`);
    } catch (err) {
      this.logger.error(`FIREBASE_SERVICE_ACCOUNT is not a valid service account JSON: ${(err as Error).message}`);
    }
  }

  async onModuleDestroy() {
    if (this.app) await deleteApp(this.app);
  }

  get enabled(): boolean {
    return !!this.messaging;
  }

  // ---- Devices and settings ----

  async register({ id: userId, sessionId }: Pick<AuthUser, 'id' | 'sessionId'>, token: string, userAgent?: string) {
    await this.prisma.pushDevice.upsert({
      where: { token },
      // A token moves to whoever signs in on that browser.
      update: { userId, sessionId, userAgent: userAgent?.slice(0, 300), lastSeenAt: new Date() },
      create: { userId, sessionId, token, userAgent: userAgent?.slice(0, 300) },
    });
    const extra = await this.prisma.pushDevice.findMany({
      where: { userId },
      orderBy: { lastSeenAt: 'desc' },
      skip: MAX_DEVICES,
      select: { id: true },
    });
    if (extra.length) await this.prisma.pushDevice.deleteMany({ where: { id: { in: extra.map((d) => d.id) } } });
    return { ok: true };
  }

  async unregister(userId: string, token: string) {
    await this.prisma.pushDevice.deleteMany({ where: { userId, token } });
    return { ok: true };
  }

  async settings(userId: string) {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { pushMessages: true, pushOrders: true, pushSocial: true, _count: { select: { pushDevices: true } } },
    });
    return { available: this.enabled, messages: u.pushMessages, orders: u.pushOrders, social: u.pushSocial, devices: u._count.pushDevices };
  }

  async updateSettings(userId: string, dto: Partial<Record<PushKind, boolean>>) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { pushMessages: dto.messages, pushOrders: dto.orders, pushSocial: dto.social },
    });
    return this.settings(userId);
  }

  // ---- Sending ----

  /** A chat message. Bursts from one chat collapse into one notification with a count. */
  chat(userIds: string[], c: { conversationId: string; senderName: string; senderAvatar: string | null; preview: string; link: string }) {
    if (!this.enabled) return;
    const now = Date.now();
    for (const userId of userIds) {
      const key = `${userId}:${c.conversationId}`;
      const prev = this.chatBursts.get(key);
      const count = prev && now - prev.at < CHAT_BURST_MS ? prev.count + 1 : 1;
      this.chatBursts.set(key, { count, at: now });
      void this.send(userId, 'messages', {
        title: count > 1 ? `${c.senderName} (${count} new messages)` : c.senderName,
        body: c.preview,
        link: c.link,
        tag: `chat-${c.conversationId}`,
        image: c.senderAvatar,
      });
    }
    if (this.chatBursts.size > 5_000) {
      for (const [k, v] of this.chatBursts) if (now - v.at > CHAT_BURST_MS) this.chatBursts.delete(k);
    }
  }

  /** The member opened the chat: the next message starts a new count. */
  chatRead(userId: string, conversationId: string) {
    this.chatBursts.delete(`${userId}:${conversationId}`);
  }

  /**
   * A new report, case, ad or digital artwork to review, for the staff who handle it: super admins and staff with that permission.
   * Several within a few minutes become one notification ("4 new reports"). Opens the admin panel.
   */
  staff(kind: StaffAlert, notice: { text: string; link?: string }, actorId?: string) {
    if (!this.enabled) return;
    const now = Date.now();
    const prev = this.staffBursts.get(kind);
    const count = prev && now - prev.at < CHAT_BURST_MS ? prev.count + 1 : 1;
    this.staffBursts.set(kind, { count, at: now });
    const noun = STAFF_ALERTS[kind];
    const content: PushContent = {
      title: count > 1 ? `${count} new ${noun}s` : `New ${noun}`,
      body: notice.text,
      // A burst opens the list; a single one opens the item.
      link: count > 1 ? `/${kind}` : notice.link,
      tag: `staff-${kind}`,
    };
    void (async () => {
      try {
        const staff = await this.prisma.user.findMany({
          where: {
            isActive: true,
            id: actorId ? { not: actorId } : undefined,
            pushDevices: { some: {} },
            OR: [{ role: 'SUPER_ADMIN' }, { role: 'STAFF', permissions: { has: kind } }],
          },
          select: { id: true },
        });
        await Promise.all(staff.map((s) => this.deliver(s.id, content, this.adminPanel)));
      } catch (err) {
        this.logger.error(`Staff push failed: ${(err as Error).message}`);
      }
    })();
  }

  /** A notice from Tulio's moderators. No settings switch turns it off. Never throws. */
  async notice(userId: string, content: PushContent): Promise<void> {
    try {
      await this.deliver(userId, content, this.site);
    } catch (err) {
      this.logger.error(`Push failed: ${(err as Error).message}`);
    }
  }

  /** Sends to all of a member's devices, if they want this kind. Never throws. */
  async send(userId: string, kind: PushKind, content: PushContent): Promise<void> {
    if (!this.messaging) return;
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { isActive: true, pushMessages: true, pushOrders: true, pushSocial: true },
      });
      const wants = !!user?.isActive && user[KIND_COLUMN[kind]];
      if (!wants) return;
      await this.deliver(userId, content, this.site);
    } catch (err) {
      this.logger.error(`Push failed: ${(err as Error).message}`);
    }
  }

  /** Sends to every device of one account; links open on `origin` (the site or the admin panel). */
  private async deliver(userId: string, content: PushContent, origin: string): Promise<void> {
    const messaging = this.messaging;
    if (!messaging) return;
    const tokens = (await this.prisma.pushDevice.findMany({ where: { userId }, select: { token: true } })).map((d) => d.token);
    if (!tokens.length) return;
    const link = `${origin}${content.link ?? '/'}`;
    const res = await messaging.sendEachForMulticast({
      tokens,
      webpush: {
        notification: {
          title: content.title,
          body: content.body,
          icon: content.image || `${this.site}/icon-192.png`,
          badge: `${this.site}/icon-192.png`,
          ...(content.tag ? { tag: content.tag, renotify: true } : {}),
        },
        fcmOptions: { link },
      },
      // Each device takes only its own part, so a browser never shows it twice.
      android: {
        priority: 'high',
        notification: { title: content.title, body: content.body, channelId: 'tulio', tag: content.tag, imageUrl: content.image || undefined },
      },
      apns: {
        // One per tag on the iPhone too: a newer one replaces it.
        headers: content.tag ? { 'apns-collapse-id': content.tag.slice(0, 64) } : undefined,
        payload: { aps: { alert: { title: content.title, body: content.body }, sound: 'default', threadId: content.tag } },
      },
      data: { link },
    });
    const dead = res.responses.flatMap((r, i) => (!r.success && r.error && DEAD_TOKEN.has(r.error.code) ? [tokens[i]] : []));
    if (dead.length) await this.prisma.pushDevice.deleteMany({ where: { token: { in: dead } } });
    const failed = res.failureCount - dead.length;
    if (failed > 0) {
      const first = res.responses.find((r) => !r.success && r.error && !DEAD_TOKEN.has(r.error.code));
      this.logger.warn(`Push to ${failed} device(s) failed: ${first?.error?.code} ${first?.error?.message}`);
    }
  }
}
