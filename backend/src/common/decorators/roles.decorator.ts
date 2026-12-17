import { SetMetadata } from '@nestjs/common';
import type { Role } from '@prisma/client';
import type { Permission } from '../permissions';

export const ROLES_KEY = 'roles';
export const PERMISSIONS_KEY = 'permissions';
export const ALLOW_PENDING_PASSWORD_KEY = 'allowPendingPassword';

/** Restrict a route to these roles. SUPER_ADMIN always passes. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
/** Any staff account (the admin panel). */
export const Staff = () => Roles('STAFF');
/** Super admins only (staff management). */
export const SuperAdmin = () => Roles('SUPER_ADMIN');
/** Staff holding every one of these permissions. SUPER_ADMIN always passes. */
export const RequirePermission = (...permissions: Permission[]) => SetMetadata(PERMISSIONS_KEY, permissions);
/** Reachable while a staff account still has to replace its temporary password. */
export const AllowPendingPassword = () => SetMetadata(ALLOW_PENDING_PASSWORD_KEY, true);
