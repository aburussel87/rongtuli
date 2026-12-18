import { Injectable } from '@nestjs/common';
import { ALL_PERMISSIONS, normalizePermissions } from '../common/permissions';
import type { User } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import type { AuthUser } from '../common/interfaces/auth-user.interface';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  /** People sign in with either their email or their username. */
  findByLogin(login: string): Promise<User | null> {
    const value = login.trim().toLowerCase().replace(/^@/, '');
    return value.includes('@')
      ? this.prisma.user.findUnique({ where: { email: value } })
      : this.prisma.user.findUnique({ where: { username: value } });
  }

  /** `asMember`: a staff account signed in on the member site gets a plain member's rights. */
  toAuthUser(user: User, asMember = false): AuthUser {
    if (asMember) {
      return { ...this.toAuthUser(user), role: 'USER', permissions: [], mustChangePassword: false };
    }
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
