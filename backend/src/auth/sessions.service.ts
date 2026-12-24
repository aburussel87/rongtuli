import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma, Session, User } from '@prisma/client';
import type { EnvironmentVariables } from '../config/env.validation';
import { PrismaService } from '../database/prisma.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { durationMs } from './auth-cookie';
import { describeDevice, type DeviceInfo } from './device.util';

/** An account keeps at most this many signed-in devices; the least recently used are signed out. */
const MAX_SESSIONS = 20;
/** "Last active" is only written when it's this old, so browsing doesn't write on every request. */
const TOUCH_EVERY_MS = 5 * 60_000;

/** What the sign-in request says about the browser. */
export interface SignInDevice {
  /** "Trust this device" was ticked: stay signed in for longer. */
  trusted: boolean;
  userAgent?: string;
}

export interface SessionView {
  id: string;
  device: DeviceInfo;
  /** The browser asking. */
  current: boolean;
  trusted: boolean;
  /** Signed in at the admin panel rather than on the website. */
  adminPanel: boolean;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
}

/** Signed-in devices. The cookie holds a session id, and deleting the row signs that device out. */
@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  lifetimeMs(trusted: boolean): number {
    return durationMs(this.config.get(trusted ? 'TRUSTED_DEVICE_EXPIRES_IN' : 'JWT_EXPIRES_IN', { infer: true }));
  }

  async start(userId: string, isStaff: boolean, device: SignInDevice): Promise<Session> {
    const session = await this.prisma.session.create({
      data: {
        userId,
        isStaff,
        trusted: device.trusted,
        userAgent: device.userAgent?.slice(0, 300),
        expiresAt: new Date(Date.now() + this.lifetimeMs(device.trusted)),
      },
    });
    const extra = await this.prisma.session.findMany({
      where: { userId, id: { not: session.id } },
      orderBy: { lastSeenAt: 'desc' },
      skip: MAX_SESSIONS - 1,
      select: { id: true },
    });
    if (extra.length) await this.prisma.session.deleteMany({ where: { id: { in: extra.map((s) => s.id) } } });
    return session;
  }

  /** The session and its account, or null when it was signed out or has expired. */
  async load(id: string): Promise<(Session & { user: User }) | null> {
    const session = await this.prisma.session.findUnique({ where: { id }, include: { user: true }, relationLoadStrategy: 'join' });
    if (!session || session.expiresAt.getTime() <= Date.now()) return null;
    if (Date.now() - session.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
      // Best effort; updateMany doesn't fail if the device was signed out meanwhile.
      void this.prisma.session.updateMany({ where: { id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
    }
    return session;
  }

  async list(user: AuthUser): Promise<SessionView[]> {
    const rows = await this.prisma.session.findMany({
      where: { ...this.visibleTo(user), expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: 'desc' },
    });
    const views = rows.map((s) => ({
      id: s.id,
      device: describeDevice(s.userAgent),
      current: s.id === user.sessionId,
      trusted: s.trusted,
      adminPanel: s.isStaff,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      expiresAt: s.expiresAt,
    }));
    return views.sort((a, b) => Number(b.current) - Number(a.current));
  }

  async end(id: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { id } });
  }

  /** Signs out one of the account's devices. */
  async revoke(user: AuthUser, id: string): Promise<void> {
    const { count } = await this.prisma.session.deleteMany({ where: { AND: [this.visibleTo(user), { id }] } });
    if (!count) throw new NotFoundException('That device is already signed out');
  }

  /** Signs out every device except the one asking. Returns the ids that were signed out. */
  async revokeOthers(user: AuthUser): Promise<string[]> {
    const others = await this.prisma.session.findMany({
      where: { AND: [this.visibleTo(user), { id: { not: user.sessionId } }] },
      select: { id: true },
    });
    const ids = others.map((s) => s.id);
    await this.prisma.session.deleteMany({ where: { id: { in: ids } } });
    return ids;
  }

  /** Trusting (or no longer trusting) a device restarts its sign-in period. */
  setTrusted(id: string, trusted: boolean): Promise<Session> {
    return this.prisma.session.update({
      where: { id },
      data: { trusted, expiresAt: new Date(Date.now() + this.lifetimeMs(trusted)) },
    });
  }

  async removeExpired(): Promise<number> {
    const { count } = await this.prisma.session.deleteMany({ where: { expiresAt: { lte: new Date() } } });
    return count;
  }

  /** Staff on the website have member rights only, so there they can't see or end admin panel sign-ins. */
  private visibleTo(user: AuthUser): Prisma.SessionWhereInput {
    return { userId: user.id, ...(user.role === 'USER' ? { isStaff: false } : {}) };
  }
}
