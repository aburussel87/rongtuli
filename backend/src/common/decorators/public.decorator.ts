import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
/** Route needs no login. A valid token still populates req.user ("soft auth"). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
