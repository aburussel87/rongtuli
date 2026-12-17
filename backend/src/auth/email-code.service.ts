import { HttpException, HttpStatus, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import type { EnvironmentVariables } from '../config/env.validation';
import { MailService } from '../mail/mail.service';

const CODE_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const RESEND_GAP_MS = 30_000;
const MAX_SENDS_PER_HOUR = 6;

interface Pending {
  hash: Buffer;
  expiresAt: number;
  attempts: number;
}

/**
 * One-time sign-in codes sent by email. Kept in memory: fine for one API instance (codes live
 * ten minutes; a restart just means asking for a new one). Move to Redis/Postgres for several.
 */
@Injectable()
export class EmailCodeService implements OnModuleInit {
  private readonly logger = new Logger(EmailCodeService.name);
  private readonly pending = new Map<string, Pending>();
  private readonly sends = new Map<string, number[]>();

  constructor(
    private readonly mail: MailService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  onModuleInit() {
    if (this.fixedCode) {
      const level = this.config.get('NODE_ENV', { infer: true }) === 'production' ? 'warn' : 'log';
      this.logger[level](
        'OTP_FIXED_CODE is set: every member sign-in code is the same and no email is sent. ' +
          'Anyone who knows a member\'s email can sign in as them. Remove it once email sending works.',
      );
    }
  }

  /** How many digits a sign-in code has, so the website can show the right number of boxes. */
  get codeLength(): number {
    return this.fixedCode?.length ?? 6;
  }

  private get fixedCode(): string | undefined {
    return this.config.get('OTP_FIXED_CODE', { infer: true });
  }

  private hash(email: string, code: string): Buffer {
    return createHash('sha256').update(`${email}\n${code}`).digest();
  }

  async send(email: string): Promise<void> {
    const now = Date.now();
    const recent = (this.sends.get(email) ?? []).filter((t) => now - t < 3_600_000);
    if (recent.length && now - recent[recent.length - 1] < RESEND_GAP_MS) {
      throw new HttpException('Please wait a few seconds before asking for another code', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (recent.length >= MAX_SENDS_PER_HOUR) {
      throw new HttpException('Too many codes requested. Try again in an hour.', HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now);
    this.sends.set(email, recent);

    const code = this.fixedCode ?? String(randomInt(0, 1_000_000)).padStart(6, '0');
    this.pending.set(email, { hash: this.hash(email, code), expiresAt: now + CODE_TTL_MS, attempts: 0 });
    this.prune();

    if (this.fixedCode) return;
    await this.mail.send({
      to: email,
      subject: `${code} is your Rongtuli sign-in code`,
      text:
        `Your Rongtuli sign-in code is ${code}\n\n` +
        `It works for 10 minutes. If you didn't try to sign in, you can ignore this email.`,
    });
  }

  /** True once per sent code. Wrong guesses count; after five the code stops working. */
  verify(email: string, code: string): boolean {
    const entry = this.pending.get(email);
    if (!entry || entry.expiresAt < Date.now() || entry.attempts >= MAX_ATTEMPTS) return false;
    entry.attempts += 1;
    const ok = timingSafeEqual(entry.hash, this.hash(email, code.trim()));
    if (ok) this.pending.delete(email);
    return ok;
  }

  private prune() {
    if (this.pending.size < 5_000 && this.sends.size < 5_000) return;
    const now = Date.now();
    for (const [k, v] of this.pending) if (v.expiresAt < now) this.pending.delete(k);
    for (const [k, v] of this.sends) if (v.every((t) => now - t > 3_600_000)) this.sends.delete(k);
  }
}
