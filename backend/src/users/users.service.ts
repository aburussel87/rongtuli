import { Injectable } from '@nestjs/common';
import { ALL_PERMISSIONS, normalizePermissions } from '../common/permissions';
import type { User } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { STAFF_ROLES, type AuthUser } from '../common/interfaces/auth-user.interface';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** Staff sign in with their username or email. A member with the same one is a different account. */
  findStaff(login: string): Promise<User | null> {
    const value = login.trim().toLowerCase().replace(/^@/, '');
    return this.prisma.user.findFirst({
      where: { role: { in: STAFF_ROLES }, ...(value.includes('@') ? { email: value } : { username: value }) },
    });
  }

  toAuthUser(user: User): AuthUser {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      email: user.email,
      role: user.role,
      adultConfirmed: user.adultConfirmedAt !== null,
      permissions:
        user.role === 'SUPER_ADMIN' ? ALL_PERMISSIONS : user.role === 'STAFF' ? normalizePermissions(user.permissions) : [],
      mustChangePassword: user.role !== 'USER' && user.mustChangePassword,
    };
  }

  /** Null when the account may act; otherwise the reason it can't. */
  blockReason(user: User): string | null {
    if (!user.isActive) return 'This account has been closed';
    if (user.suspendedUntil && user.suspendedUntil > new Date()) {
      return `This account is suspended until ${user.suspendedUntil.toISOString().slice(0, 10)}`;
    }
    return null;
  }
}
