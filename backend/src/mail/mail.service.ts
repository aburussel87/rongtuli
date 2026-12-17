import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../config/env.validation';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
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
        }),
      });
      if (!res.ok) this.logger.error(`Mail send failed: ${res.status} ${await res.text()}`);
    } catch (err) {
      // Email is best-effort: a provider outage must not fail the user's request.
      this.logger.error(`Mail send failed: ${(err as Error).message}`);
    }
  }
}
