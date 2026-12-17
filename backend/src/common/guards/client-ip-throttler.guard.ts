import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { clientIp } from '../utils/client-ip';

/**
 * Rate limits per real client IP. Without this, everyone behind the same CDN edge would share
 * one bucket (and one person could exhaust it for everyone).
 */
@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, unknown>): Promise<string> {
    const request = req as unknown as Request;
    // main.ts sets Express's "trust proxy" only when TRUST_PROXY=true, so this mirrors the env flag.
    return clientIp(request, Boolean(request.app?.get('trust proxy')));
  }
}
