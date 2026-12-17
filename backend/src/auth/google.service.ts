import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import type { EnvironmentVariables } from '../config/env.validation';

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

export interface GoogleProfile {
  email: string;
  name?: string;
  picture?: string;
}

/** Google sign-in (OAuth 2.0 authorization code flow with PKCE, OpenID Connect). */
@Injectable()
export class GoogleService {
  constructor(private readonly config: ConfigService<EnvironmentVariables, true>) {}

  get enabled(): boolean {
    return !!this.config.get('GOOGLE_CLIENT_ID', { infer: true });
  }

  /** The callback goes through the website's own /api proxy so the session cookie is first-party. */
  redirectUri(origin: string): string {
    return `${origin}/api/auth/google/callback`;
  }

  /** Values to keep in a short-lived cookie between the redirect to Google and the callback. */
  start(origin: string) {
    const state = randomBytes(24).toString('base64url');
    const nonce = randomBytes(24).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const url = new URL(AUTH_URL);
    url.search = new URLSearchParams({
      client_id: this.config.get('GOOGLE_CLIENT_ID', { infer: true })!,
      redirect_uri: this.redirectUri(origin),
      response_type: 'code',
      scope: 'openid email profile',
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    }).toString();
    return { url: url.toString(), state, nonce, verifier };
  }

  /**
   * Swaps the code for an ID token. The token comes straight from Google over TLS in exchange for
   * our client secret, so its claims are checked (issuer, audience, expiry, nonce) without fetching
   * Google's signing keys (OpenID Connect Core 3.1.3.7).
   */
  async finish(origin: string, code: string, verifier: string, nonce: string): Promise<GoogleProfile> {
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: this.config.get('GOOGLE_CLIENT_ID', { infer: true })!,
        client_secret: this.config.get('GOOGLE_CLIENT_SECRET', { infer: true })!,
        redirect_uri: this.redirectUri(origin),
        grant_type: 'authorization_code',
        code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new UnauthorizedException('Google sign-in failed');
    const { id_token: idToken } = (await res.json()) as { id_token?: string };
    if (!idToken) throw new UnauthorizedException('Google sign-in failed');

    const claims = JSON.parse(Buffer.from(idToken.split('.')[1] ?? '', 'base64url').toString('utf8')) as {
      iss?: string;
      aud?: string;
      exp?: number;
      nonce?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };
    const issuerOk = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
    if (
      !issuerOk ||
      claims.aud !== this.config.get('GOOGLE_CLIENT_ID', { infer: true }) ||
      !claims.exp ||
      claims.exp * 1000 < Date.now() ||
      claims.nonce !== nonce
    ) {
      throw new UnauthorizedException('Google sign-in failed');
    }
    if (!claims.email || claims.email_verified !== true) {
      throw new UnauthorizedException('Your Google account has no verified email address');
    }
    return { email: claims.email.toLowerCase(), name: claims.name, picture: claims.picture };
  }
}
