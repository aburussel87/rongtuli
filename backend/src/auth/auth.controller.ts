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
import { isStaff, type AuthUser } from '../common/interfaces/auth-user.interface';
import { appOf, authCookieOptions, cookieName, readAuthCookie, setAuthCookie, type SessionToken } from './auth-cookie';
import { AuthService } from './auth.service';
import { EmailCodeService } from './email-code.service';
import { GoogleService } from './google.service';
import { SessionsService, type SignInDevice } from './sessions.service';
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
  t: boolean; // "Trust this device" was ticked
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
    private readonly sessions: SessionsService,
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
  async verifyEmailCode(@Body() dto: VerifyEmailCodeDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.verifyEmailCode(dto.email, dto.code, this.device(req, dto.trust));
    await this.signIn(req, res, result.session);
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
    const payload: OAuthState = { typ: 'oauth', s: state, n: nonce, v: verifier, x: safeNext(q.next), t: q.trust === true };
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
      const result = await this.auth.memberSignIn(profile, this.device(req, saved.t));
      res.clearCookie(OAUTH_COOKIE, this.oauthCookieOptions());
      await this.signIn(req, res, result.session);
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
  async staffLogin(@Body() dto: StaffLoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.staffLogin(dto, this.device(req, dto.trust));
    await this.signIn(req, res, result.session, true);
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
    const result = await this.auth.changePassword(user, dto);
    setAuthCookie(res, this.config, result.session, true);
    return { user: result.user };
  }

  // ───────────── Everyone ─────────────

  @Public()
  @Post('logout')
  @HttpCode(200)
  async logout(@CurrentUser() user: AuthUser | undefined, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    if (user?.sessionId) await this.sessions.end(user.sessionId);
    const staff = user ? isStaff(user.role) : appOf(req, this.config) === 'panel';
    res.clearCookie(cookieName(this.config, staff), authCookieOptions(this.config));
    return { ok: true };
  }

  @AllowPendingPassword()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user);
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
    return this.auth.issueWsTicket(user);
  }

  private siteUrl(): string {
    return this.config.get('PUBLIC_SITE_URL', { infer: true }).replace(/\/+$/, '');
  }

  private oauthCookieOptions() {
    return { ...authCookieOptions(this.config), path: OAUTH_COOKIE_PATH };
  }

  private device(req: Request, trust?: boolean): SignInDevice {
    return { trusted: trust === true, userAgent: req.headers['user-agent'] };
  }

  /** Hands the browser its new session. The one it had before, if any, ends. */
  private async signIn(req: Request, res: Response, session: SessionToken, staff = false) {
    await this.auth.endPrevious(readAuthCookie(req, this.config, staff));
    setAuthCookie(res, this.config, session, staff);
  }
}
