import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Session, User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'node:crypto';
import type { EnvironmentVariables } from '../config/env.validation';
import { PrismaService } from '../database/prisma.service';
import { UsersService } from '../users/users.service';
import { isStaff, type AuthUser } from '../common/interfaces/auth-user.interface';
import { EmailCodeService } from './email-code.service';
import type { SessionToken } from './auth-cookie';
import type { GoogleProfile } from './google.service';
import { LoginAttemptsService } from './login-attempts.service';
import { BCRYPT_COST, memberSecret, passwordVersion, staffPasswordProblem } from './password.util';
import { SessionsService, type SignInDevice } from './sessions.service';
import type { ChangePasswordDto, FinishSignupDto, StaffLoginDto } from './dto/auth.dto';

export interface JwtPayload {
  sub: string;
  /** The signed-in device (Session.id). */
  sid: string;
  role: string;
  pv: string;
  typ?: 'ws';
  /** 'member': a staff account signed in on the member site (email code or Google). Member rights only. */
  as?: 'member';
}

/** A staff account using a member session (signed in on the site, not the admin panel). */
const isMemberSession = (session: AuthUser, user: Pick<User, 'role'>) => session.role === 'USER' && user.role !== 'USER';

// A real bcrypt hash of a random string: comparing against it costs the same as a real check,
// so unknown usernames take as long to reject as wrong passwords.
const DUMMY_HASH = '$2b$12$FCjmCx44LRU8qQCYAdKZgu8o6JHKnwchZHrwHsQp9scailRjZTBRm';
const INVALID = 'Wrong username or password';
const USERNAME_RE = /^[a-z0-9](?:[a-z0-9._]{1,28})[a-z0-9]$/;
const FINISH_SIGNUP_WINDOW_MS = 7 * 86_400_000;

export interface SignInResult {
  user: AuthUser;
  session: SessionToken;
  /** A member account was just created: the site asks them to choose a name and username. */
  isNew: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly attempts: LoginAttemptsService,
    private readonly codes: EmailCodeService,
    private readonly sessions: SessionsService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  // ───────────── Members: email code or Google ─────────────

  /** Always looks the same to the caller, so it can't be used to discover registered emails. */
  async sendEmailCode(email: string): Promise<void> {
    // Staff may get codes too: that signs them in as a member, never with staff rights.
    await this.codes.send(email);
  }

  async verifyEmailCode(email: string, code: string, device: SignInDevice): Promise<SignInResult> {
    const key = `code:${email}`;
    const locked = this.attempts.lockedFor(key);
    if (locked > 0) {
      throw new HttpException(`Too many wrong codes. Try again in ${Math.ceil(locked / 60_000)} minutes.`, HttpStatus.TOO_MANY_REQUESTS);
    }
    if (!this.codes.verify(email, code)) {
      this.attempts.recordFailure(key);
      throw new UnauthorizedException('That code is wrong or has expired. Ask for a new one.');
    }
    this.attempts.clear(key);
    return this.memberSignIn({ email }, device);
  }

  /** Finds or creates the member for a verified email address (from a code or from Google). */
  async memberSignIn(profile: GoogleProfile, device: SignInDevice): Promise<SignInResult> {
    const email = profile.email.toLowerCase();
    let user = await this.prisma.user.findUnique({ where: { email } });
    let isNew = false;
    if (!user) {
      user = await this.createMember(email, profile.name);
      isNew = true;
    }
    const blocked = this.users.blockReason(user);
    if (blocked) throw new ForbiddenException(blocked);

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    // Staff signing in here get a member session: staff powers still need the admin panel's password.
    const asMember = isStaff(user.role);
    return { user: this.users.toAuthUser(user, asMember), session: await this.startSession(user, device, asMember), isNew };
  }

  private async createMember(email: string, name?: string): Promise<User> {
    const local = email.split('@')[0] ?? 'member';
    const displayName = (name?.trim() || local.replace(/[._+-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())).slice(0, 60);
    let base = local
      .toLowerCase()
      .replace(/\+.*$/, '')
      .replace(/[^a-z0-9._]/g, '')
      .replace(/[._]{2,}/g, '.')
      .replace(/^[._]+|[._]+$/g, '')
      .slice(0, 24);
    if (base.length < 3) base = `artist${base}`;

    for (let i = 0; i < 8; i++) {
      const username = i === 0 ? base : `${base.slice(0, 24)}${randomInt(1000, 10000)}`;
      if (!USERNAME_RE.test(username)) continue;
      const taken = await this.prisma.user.findUnique({ where: { username }, select: { id: true } });
      if (taken) continue;
      try {
        return await this.prisma.user.create({
          data: { email, username, displayName: displayName || username, passwordHash: memberSecret(), role: 'USER' },
        });
      } catch (err) {
        // Lost a race for the same email or username: use the winner, or try another name.
        const existing = await this.prisma.user.findUnique({ where: { email } });
        if (existing) return existing;
        if (i === 7) throw err;
      }
    }
    throw new ConflictException('Could not create your account. Please try again.');
  }

  /** New members pick their public name and username once, right after their first sign-in. */
  async finishSignup(userId: string, dto: FinishSignupDto): Promise<AuthUser> {
    const user = await this.users.findById(userId);
    if (!user || user.role !== 'USER') throw new ForbiddenException();
    if (Date.now() - user.createdAt.getTime() > FINISH_SIGNUP_WINDOW_MS) {
      throw new ForbiddenException('Your username can no longer be changed. Contact support if you need help.');
    }
    if (dto.username !== user.username) {
      const taken = await this.prisma.user.findUnique({ where: { username: dto.username }, select: { id: true } });
      if (taken) throw new ConflictException('That username is taken');
    }
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { username: dto.username, displayName: dto.displayName },
    });
    return this.users.toAuthUser(updated);
  }

  // ───────────── Staff: username + password ─────────────

  async staffLogin(dto: StaffLoginDto, device: SignInDevice): Promise<{ user: AuthUser; session: SessionToken }> {
    const key = `staff:${dto.login.toLowerCase()}`;
    const locked = this.attempts.lockedFor(key);
    if (locked > 0) {
      throw new HttpException(`Too many failed attempts. Try again in ${Math.ceil(locked / 60_000)} minutes.`, HttpStatus.TOO_MANY_REQUESTS);
    }
    const found = await this.users.findByLogin(dto.login);
    const user = found && isStaff(found.role) ? found : null;
    const ok = await bcrypt.compare(dto.password, user?.passwordHash.startsWith('$2') ? user.passwordHash : DUMMY_HASH);
    if (!user || !ok) {
      this.attempts.recordFailure(key);
      throw new UnauthorizedException(INVALID);
    }
    const blocked = this.users.blockReason(user);
    if (blocked) throw new ForbiddenException(blocked);

    this.attempts.clear(key);
    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    return { user: this.users.toAuthUser(user), session: await this.startSession(user, device) };
  }

  async changePassword(session: AuthUser, dto: ChangePasswordDto): Promise<{ user: AuthUser; session: SessionToken }> {
    const user = await this.users.findById(session.id);
    if (!user || !isStaff(user.role)) throw new ForbiddenException('Only staff accounts have passwords');
    // A member session (staff signed in on the site) can't turn itself into a staff session here.
    if (isMemberSession(session, user)) throw new ForbiddenException('Change your password in the admin panel');
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Your current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('The new password must be different from the current one');
    }
    const problem = staffPasswordProblem(dto.newPassword, user.username);
    if (problem) throw new BadRequestException(problem);

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(dto.newPassword, BCRYPT_COST), mustChangePassword: false },
    });
    // Every other device is signed out; this one continues with a token for the new password.
    await this.prisma.session.deleteMany({ where: { userId: user.id, id: { not: session.sessionId } } });
    const current = await this.prisma.session.findUniqueOrThrow({ where: { id: session.sessionId } });
    return { user: this.users.toAuthUser(updated), session: await this.issueToken(updated, current) };
  }

  // ───────────── Sessions ─────────────

  private async startSession(user: User, device: SignInDevice, asMember = false): Promise<SessionToken> {
    return this.issueToken(user, await this.sessions.start(user.id, isStaff(user.role) && !asMember, device));
  }

  /** The token for a signed-in device's cookie. It expires together with the session. */
  private async issueToken(user: User, session: Session): Promise<SessionToken> {
    const seconds = Math.max(1, Math.floor((session.expiresAt.getTime() - Date.now()) / 1000));
    return { token: await this.jwt.signAsync(this.payload(user, session.id, !session.isStaff), { expiresIn: seconds }), expiresAt: session.expiresAt };
  }

  private payload(user: User, sid: string, asMember: boolean): JwtPayload {
    const payload: JwtPayload = { sub: user.id, sid, role: user.role, pv: passwordVersion(user.passwordHash) };
    if (asMember && isStaff(user.role)) payload.as = 'member';
    return payload;
  }

  /** Turns "Trust this device" on or off for the device asking, which gets a token with the new lifetime. */
  async trustDevice(current: AuthUser, trusted: boolean): Promise<SessionToken> {
    const user = await this.users.findById(current.id);
    if (!user || !current.sessionId) throw new UnauthorizedException();
    return this.issueToken(user, await this.sessions.setTrusted(current.sessionId, trusted));
  }

  /** Ends the session a browser already had, when it signs in again: its cookie is about to be replaced. */
  async endPrevious(token: string | undefined): Promise<void> {
    if (!token) return;
    const payload = await this.jwt.verifyAsync<JwtPayload>(token, { algorithms: ['HS256'] }).catch(() => null);
    if (payload && !payload.typ && typeof payload.sid === 'string') await this.sessions.end(payload.sid);
  }

  /** Short-lived ticket for the WebSocket handshake; the session token itself never goes there. */
  async issueWsTicket(session: AuthUser): Promise<{ ticket: string; url: string }> {
    const user = await this.users.findById(session.id);
    if (!user || !session.sessionId) throw new UnauthorizedException();
    const payload: JwtPayload = { ...this.payload(user, session.sessionId, isMemberSession(session, user)), typ: 'ws' };
    return {
      ticket: await this.jwt.signAsync(payload, { expiresIn: 60 }),
      url: this.config.get('PUBLIC_API_URL', { infer: true }),
    };
  }

  /**
   * Verifies a token and reloads the session and its user on every request, so signing a device out,
   * deactivation, suspension, role and password changes take effect immediately.
   */
  async verifyToken(token: string, expectType?: 'ws'): Promise<{ user: User; authUser: AuthUser } | null> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token, { algorithms: ['HS256'] });
    } catch {
      return null;
    }
    if ((payload.typ ?? undefined) !== expectType) return null;
    if (typeof payload.sub !== 'string' || typeof payload.sid !== 'string' || typeof payload.pv !== 'string') return null;
    const session = await this.sessions.load(payload.sid);
    if (!session || session.userId !== payload.sub) return null;
    const { user } = session;
    if (this.users.blockReason(user)) return null;
    if (passwordVersion(user.passwordHash) !== payload.pv) return null;
    // A role change (member ↔ staff) ends old sessions too.
    if (payload.role !== user.role) return null;
    if (payload.as !== undefined && payload.as !== 'member') return null;
    return { user, authUser: { ...this.users.toAuthUser(user, payload.as === 'member'), sessionId: session.id } };
  }

  async confirmAdult(userId: string): Promise<AuthUser> {
    const user = await this.prisma.user.update({ where: { id: userId }, data: { adultConfirmedAt: new Date() } });
    return this.users.toAuthUser(user);
  }

  async me(session: AuthUser): Promise<AuthUser & { avatarUrl: string | null; commissionsOpen: boolean; canChangeUsername: boolean }> {
    const user = await this.users.findById(session.id);
    if (!user) throw new UnauthorizedException();
    return {
      ...this.users.toAuthUser(user, isMemberSession(session, user)),
      avatarUrl: user.avatarUrl,
      commissionsOpen: user.commissionsOpen,
      canChangeUsername: user.role === 'USER' && Date.now() - user.createdAt.getTime() < FINISH_SIGNUP_WINDOW_MS,
    };
  }
}
