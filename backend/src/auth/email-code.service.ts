import { HttpException, HttpStatus, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import type { EnvironmentVariables } from '../config/env.validation';
import { MailService } from '../mail/mail.service';

const CODE_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const RESEND_GAP_MS = 30_000;
const MAX_SENDS_PER_HOUR = 6;

/** What a code is for. A code for one thing doesn't work for the other. */
export type CodePurpose = 'sign-in' | 'keys';
const WORDS = {
  'sign-in': {
    name: 'sign-in code',
    todo: 'Enter this code on Tulio to finish signing in.',
    ignore: "If you didn't try to sign in, you can ignore this email. Someone may have typed your address by mistake.",
    footer: 'Member sign-in',
  },
  keys: {
    name: 'code for new account keys',
    todo: 'Enter this code on Tulio to replace your account keys. Artworks locked with the old ones then open only with their own artwork key.',
    ignore: "If you didn't ask for this, someone is signed in as you: sign out your other devices in Settings and don't share this code.",
    footer: 'Account keys',
  },
} as const;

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

  async send(email: string, purpose: CodePurpose = 'sign-in'): Promise<void> {
    const now = Date.now();
    const key = `${purpose}:${email}`;
    const recent = (this.sends.get(key) ?? []).filter((t) => now - t < 3_600_000);
    if (recent.length && now - recent[recent.length - 1] < RESEND_GAP_MS) {
      throw new HttpException('Please wait a few seconds before asking for another code', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (recent.length >= MAX_SENDS_PER_HOUR) {
      throw new HttpException('Too many codes requested. Try again in an hour.', HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now);
    this.sends.set(key, recent);

    const code = this.fixedCode ?? String(randomInt(0, 1_000_000)).padStart(6, '0');
    this.pending.set(key, { hash: this.hash(email, code), expiresAt: now + CODE_TTL_MS, attempts: 0 });
    this.prune();

    if (this.fixedCode) return;
    await this.mail.send({
      to: email,
      subject: `${code} is your Tulio ${WORDS[purpose].name}`,
      text: `Your Tulio ${WORDS[purpose].name} is ${code}\n\nIt works for 10 minutes. ${WORDS[purpose].ignore}`,
      html: this.codeHtml(code, purpose),
    });
  }

  /** The code is digits only and the site URL comes from config, so nothing here needs escaping. */
  private codeHtml(code: string, purpose: CodePurpose): string {
    const words = WORDS[purpose];
    const site = this.config.get('PUBLIC_SITE_URL', { infer: true }).replace(/\/+$/, '');
    const select = '-webkit-user-select:all;-moz-user-select:all;user-select:all';
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Your Tulio ${words.name}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;color:#111827;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">Your ${words.name} is ${code}. It works for 10 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 16px"><a href="${site}" style="text-decoration:none;color:#4f46e5;font-size:20px;font-weight:700"><img src="${site}/icon-192.png" width="42" height="42" alt="Tulio" style="display:inline-block;vertical-align:middle;border:0;width:42px;height:42px;border-radius:10px"><span style="vertical-align:middle;padding-left:9px">Tulio</span></a></td></tr>
<tr><td style="background:#fff;border-radius:14px;padding:28px 26px">
<h1 style="margin:0 0 16px;font-size:21px;line-height:1.3;color:#111827">Your ${words.name}</h1>
<p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#111827">${words.todo}</p>
<div style="margin:0 0 16px;padding:18px 16px;background:#f5f5ff;border:1px solid #e0e0fb;border-radius:10px;text-align:center;font-size:34px;font-weight:700;letter-spacing:8px;color:#111827;font-family:Menlo,Consolas,monospace;cursor:text;${select}"><span style="${select}">${code}</span></div>
<p style="margin:-6px 0 18px;font-size:13px;line-height:1.5;color:#6b7280;text-align:center">Tap or click the code once to select it, then copy.</p>
<p style="margin:0;font-size:15px;line-height:1.6;color:#111827">It works for 10 minutes.</p>
</td></tr>
<tr><td style="padding:20px 8px 0;font-size:13px;line-height:1.6;color:#6b7280">
<p style="margin:0 0 10px">${words.ignore}</p>
<p style="margin:0 0 10px"><a href="${site}" style="color:#4f46e5;text-decoration:none">Tulio</a> · ${words.footer}</p>
<p style="margin:0">Never share this code: nobody from Tulio will ask for it.</p>
</td></tr></table></td></tr></table>
</body></html>`;
  }

  /** True once per sent code. Wrong guesses count; after five the code stops working. */
  verify(email: string, code: string, purpose: CodePurpose = 'sign-in'): boolean {
    const entry = this.pending.get(`${purpose}:${email}`);
    if (!entry || entry.expiresAt < Date.now() || entry.attempts >= MAX_ATTEMPTS) return false;
    entry.attempts += 1;
    const ok = timingSafeEqual(entry.hash, this.hash(email, code.trim()));
    if (ok) this.pending.delete(`${purpose}:${email}`);
    return ok;
  }

  private prune() {
    if (this.pending.size < 5_000 && this.sends.size < 5_000) return;
    const now = Date.now();
    for (const [k, v] of this.pending) if (v.expiresAt < now) this.pending.delete(k);
    for (const [k, v] of this.sends) if (v.every((t) => now - t > 3_600_000)) this.sends.delete(k);
  }
}
