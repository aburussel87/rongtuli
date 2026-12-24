import type { Role } from '@prisma/client';
import type { Permission } from '../permissions';

/** The signed-in user attached to `req.user` by JwtAuthGuard. Never contains secrets. */
export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: Role;
  adultConfirmed: boolean;
  /** Effective permissions: every permission for super admins, none for members. */
  permissions: Permission[];
  /** Staff signed in with a temporary password: only changing it is allowed until they do. */
  mustChangePassword: boolean;
  /** The signed-in device this request came from. Set by AuthService.verifyToken. */
  sessionId?: string;
}

export const STAFF_ROLES: Role[] = ['STAFF', 'SUPER_ADMIN'];
export const isStaff = (role: Role | undefined): boolean => !!role && STAFF_ROLES.includes(role);

/** Accounts the website shows. Staff accounts exist only in the admin panel. */
export const PUBLIC_MEMBER = { role: 'USER', isActive: true } as const;

/** True when the user is staff holding this permission (super admins hold all of them). */
export const can = (user: Pick<AuthUser, 'role' | 'permissions'> | undefined | null, permission: Permission): boolean =>
  !!user && isStaff(user.role) && (user.role === 'SUPER_ADMIN' || user.permissions.includes(permission));
