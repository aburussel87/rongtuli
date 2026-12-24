import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { EnvironmentVariables } from '../../config/env.validation';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';
import { ALLOW_PENDING_PASSWORD_KEY } from '../../common/decorators/roles.decorator';
import type { AuthUser } from '../../common/interfaces/auth-user.interface';
import { appOf, readAuthCookie } from '../auth-cookie';
import { AuthService } from '../auth.service';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const { token, fromCookie } = this.extractToken(req);
    const verified = token ? await this.auth.verifyToken(token) : null;

    if (isPublic) {
      // Soft auth: public pages can personalise (liked/saved state, staff extras); a bad token is ignored.
      if (verified) req.user = verified.authUser;
      return true;
    }

    if (!verified) throw new UnauthorizedException('Please log in to continue');

    // CSRF: browsers won't add custom headers to cross-site form posts, so requiring one on
    // cookie-authenticated writes blocks CSRF. Bearer tokens can't be sent cross-site implicitly.
    if (fromCookie && !SAFE_METHODS.has(req.method) && !req.headers['x-requested-with']) {
      throw new ForbiddenException('Missing X-Requested-With header');
    }

    // Staff on a temporary password may only replace it (and read who they are) until they do.
    if (verified.authUser.mustChangePassword) {
      const allowed = this.reflector.getAllAndOverride<boolean>(ALLOW_PENDING_PASSWORD_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (!allowed) throw new ForbiddenException('Choose a new password to continue');
    }

    req.user = verified.authUser;
    return true;
  }

  private extractToken(req: Request): { token?: string; fromCookie: boolean } {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) return { token: header.slice(7).trim(), fromCookie: false };
    const app = appOf(req, this.config);
    const staff = app === 'site' ? undefined : readAuthCookie(req, this.config, true);
    const cookie = staff ?? (app === 'panel' ? undefined : readAuthCookie(req, this.config, false));
    return { token: cookie, fromCookie: Boolean(cookie) };
  }
}
