import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@prisma/client';
import type { Request } from 'express';
import { PERMISSIONS_KEY, ROLES_KEY } from '../../common/decorators/roles.decorator';
import { can, type AuthUser } from '../../common/interfaces/auth-user.interface';
import type { Permission } from '../../common/permissions';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const targets = [context.getHandler(), context.getClass()];
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    const permissions = this.reflector.getAllAndOverride<Permission[] | undefined>(PERMISSIONS_KEY, targets);
    if (!roles?.length && !permissions?.length) return true;

    const user = context.switchToHttp().getRequest<Request & { user?: AuthUser }>().user;
    const roleOk = !roles?.length || (!!user && (user.role === 'SUPER_ADMIN' || roles.includes(user.role)));
    const permOk = !permissions?.length || permissions.every((p) => can(user, p));
    if (user && roleOk && permOk) return true;
    throw new ForbiddenException('You do not have permission to do this');
  }
}
