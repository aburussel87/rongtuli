import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../config/env.validation';

/** Each try waits at most this long for Resend. */
const TIMEOUT_MS = 5_000;
const MAX_ATTEMPTS = 3;
/** Pause before the 2nd and 3rd tries. Worst case a send takes ~17.5 s. */
const BACKOFF_MS = [500, 2_000];

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Sends transactional email. The "log" driver prints messages instead (development), so flows
 * like password reset can be tested without a mail provider.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService<EnvironmentVariables, true>) {}

  async send(message: MailMessage): Promise<void> {
    const driver = this.config.get('MAIL_DRIVER', { infer: true });
    if (driver === 'log') {
      this.logger.log(`[mail:log] to=${message.to} subject="${message.subject}"\n${message.text}`);
      return;
    }
    const replyTo = this.config.get('MAIL_REPLY_TO', { infer: true });
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${this.config.get('RESEND_API_KEY', { infer: true })}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: this.config.get('MAIL_FROM', { infer: true }),
            to: [message.to],
            subject: message.subject,
            text: message.text,
            ...(message.html ? { html: message.html } : {}),
            ...(replyTo ? { reply_to: replyTo } : {}),
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (res.ok) return;
        const detail = (await res.text()).slice(0, 300);
        // 4xx (other than 429) means the request itself is wrong: retrying won't help.
        if (!(res.status === 429 || res.status >= 500) || attempt === MAX_ATTEMPTS) {
          this.logger.error(`Mail send failed after ${attempt} attempt(s): ${res.status} ${detail}`);
          return;
        }
      } catch (err) {
        // Email is best-effort: a provider outage or timeout must not fail the user's request.
        if (attempt === MAX_ATTEMPTS) {
          this.logger.error(`Mail send failed after ${attempt} attempt(s): ${(err as Error).message}`);
          return;
        }
      }
      await new Promise((r) => setTimeout(r, BACKOFF_MS[attempt - 1]));
    }
  }
}
