import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'auth:isPublic';

/** Opens a route to requests without a session. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/**
 * Routes owned by other modules that must stay open. They are listed here so
 * the auth module does not edit their folders; those modules can switch to
 * `@Public()` later.
 */
export const PUBLIC_PATHS = [
  '/health',
  '/about.json',
  '/docs',
  '/docs-json',
  '/oauth/callback/',
];

export function isPublicPath(path: string): boolean {
  return PUBLIC_PATHS.some(
    (p) =>
      path === p ||
      (p.endsWith('/') ? path.startsWith(p) : path.startsWith(`${p}/`)),
  );
}
