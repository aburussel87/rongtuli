import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export interface ChargeRequest {
  amountCents: number;
  description: string;
  buyerId: string;
}

/**
 * Payment provider boundary. This build ships a TEST provider that approves every charge and
 * never sees card data: the checkout page collects nothing sensitive. To go live, replace the two
 * methods with a marketplace product that holds funds until release (e.g. Stripe Connect with
 * separate charges and transfers) and keep the same return shapes.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  readonly mode = 'test' as const;

  async charge(req: ChargeRequest): Promise<{ ref: string }> {
    const ref = `test_${randomUUID()}`;
    this.logger.log(`[test payment] charged ${req.amountCents}c for "${req.description}" → ${ref}`);
    return { ref };
  }

  async refund(ref: string | null | undefined, amountCents: number, reason: string): Promise<void> {
    if (amountCents <= 0) return;
    this.logger.log(`[test payment] refunded ${amountCents}c on ${ref ?? 'n/a'} (${reason})`);
  }
}
