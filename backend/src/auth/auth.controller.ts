import { Body, Controller, Get, HttpCode, HttpException, Logger, Post, Query, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { EnvironmentVariables } from '../config/env.validation';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AllowPendingPassword } from '../common/decorators/roles.decorator';
import type { AuthUser } from '../common/interfaces/auth-user.interface';
import { authCookieOptions } from './auth-cookie';
import { AuthService } from './auth.service';
import { EmailCodeService } from './email-code.service';
import { GoogleService } from './google.service';
import {
  ChangePasswordDto,
  ConfirmAdultDto,
  FinishSignupDto,
  GoogleStartQueryDto,
  SendEmailCodeDto,
  StaffLoginDto,
  VerifyEmailCodeDto,
} from './dto/auth.dto';

const OAUTH_COOKIE = 'rt_oauth';
const OAUTH_COOKIE_PATH = '/api/auth/google';

interface OAuthState {
  typ: 'oauth';
  s: string; // state
  n: string; // nonce
  v: string; // PKCE verifier
  x: string; // where to go afterwards
}

/** Only same-site paths, so the redirect after sign-in can't be pointed at another site. */
const safeNext = (value?: string): string =>
  value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : '/';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly auth: AuthService,
    private readonly google: GoogleService,
    private readonly codes: EmailCodeService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  /** Which sign-in methods the website should show. */
  @Public()
  @Get('providers')
  providers() {
    return { google: this.google.enabled, emailCode: true, codeLength: this.codes.codeLength };
  }

  // ───────────── Members: email code ─────────────

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('email-code')
  @HttpCode(200)
  async sendEmailCode(@Body() dto: SendEmailCodeDto) {
    await this.auth.sendEmailCode(dto.email);
    return { ok: true, message: 'We sent a code to your email. It works for 10 minutes.' };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('email-code/verify')
  @HttpCode(200)
  async verifyEmailCode(@Body() dto: VerifyEmailCodeDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.verifyEmailCode(dto.email, dto.code);
    this.setCookie(res, result.token);
    return { user: result.user, isNew: result.isNew };
  }

  // ───────────── Members: Google ─────────────

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get('google')
  async googleStart(@Query() q: GoogleStartQueryDto, @Res() res: Response) {
    const site = this.siteUrl();
    if (!this.google.enabled) return res.redirect(302, `${site}/login?error=${encodeURIComponent('Google sign-in is not set up yet')}`);
    const { url, state, nonce, verifier } = this.google.start(site);
    const payload: OAuthState = { typ: 'oauth', s: state, n: nonce, v: verifier, x: safeNext(q.next) };
    const sealed = await this.jwt.signAsync(payload, { expiresIn: 600 });
    res.cookie(OAUTH_COOKIE, sealed, { ...this.oauthCookieOptions(), maxAge: 600_000 });
    return res.redirect(302, url);
  }

  @Public()
  @Get('google/callback')
  async googleCallback(@Req() req: Request, @Res() res: Response) {
    const site = this.siteUrl();
    const fail = (message: string) => {
      res.clearCookie(OAUTH_COOKIE, this.oauthCookieOptions());
      return res.redirect(302, `${site}/login?error=${encodeURIComponent(message)}`);
    };
    const { code, state, error } = req.query as Record<string, string | undefined>;
    if (error) return fail(error === 'access_denied' ? 'Google sign-in was cancelled' : 'Google sign-in failed');

    let saved: OAuthState;
    try {
      saved = await this.jwt.verifyAsync<OAuthState>(String(req.cookies?.[OAUTH_COOKIE] ?? ''), { algorithms: ['HS256'] });
    } catch {
      return fail('Your sign-in took too long. Please try again.');
    }
    if (saved.typ !== 'oauth' || !code || !state || state !== saved.s) return fail('Google sign-in failed. Please try again.');

    try {
      const profile = await this.google.finish(site, code, saved.v, saved.n);
      const result = await this.auth.memberSignIn(profile);
      res.clearCookie(OAUTH_COOKIE, this.oauthCookieOptions());
      this.setCookie(res, result.token);
      const next = safeNext(saved.x);
      return res.redirect(302, result.isNew ? `${site}/welcome?next=${encodeURIComponent(next)}` : `${site}${next}`);
    } catch (err) {
      if (err instanceof HttpException) return fail(err.message);
      this.logger.warn(`Google sign-in failed: ${(err as Error).message}`);
      return fail('Google sign-in failed. Please try again.');
    }
  }

  /** New members choose their public name and username. */
  @Post('finish-signup')
  @HttpCode(200)
  finishSignup(@CurrentUser() user: AuthUser, @Body() dto: FinishSignupDto) {
    return this.auth.finishSignup(user.id, dto);
  }

  // ───────────── Staff ─────────────

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('staff/login')
  @HttpCode(200)
  async staffLogin(@Body() dto: StaffLoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.staffLogin(dto);
    this.setCookie(res, result.token);
    return { user: result.user };
  }

  @AllowPendingPassword()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('change-password')
  @HttpCode(200)
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.changePassword(user.id, dto);
    this.setCookie(res, result.token);
    return { user: result.user };
  }

  // ───────────── Everyone ─────────────

  @Public()
  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(this.config.get('AUTH_COOKIE_NAME', { infer: true }), authCookieOptions(this.config, false));
    return { ok: true };
  }

  @AllowPendingPassword()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  @Post('confirm-adult')
  @HttpCode(200)
  confirmAdult(@CurrentUser() user: AuthUser, @Body() _dto: ConfirmAdultDto) {
    return this.auth.confirmAdult(user.id);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('ws-ticket')
  @HttpCode(200)
  wsTicket(@CurrentUser() user: AuthUser) {
    return this.auth.issueWsTicket(user.id);
  }

  private siteUrl(): string {
    return this.config.get('PUBLIC_SITE_URL', { infer: true }).replace(/\/+$/, '');
  }

  private oauthCookieOptions() {
    const { maxAge: _ignored, ...base } = authCookieOptions(this.config, false);
    return { ...base, path: OAUTH_COOKIE_PATH };
  }

  private setCookie(res: Response, token: string) {
    res.cookie(this.config.get('AUTH_COOKIE_NAME', { infer: true }), token, authCookieOptions(this.config));
  }
}
