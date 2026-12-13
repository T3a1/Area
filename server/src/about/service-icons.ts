import { fileURLToPath } from 'node:url';

/** URL path the service logos are served at. */
export const ICONS_PATH = '/static/services';

/**
 * Folder of the service logos: `server/static/services/`, two levels up from
 * this file both in `src/about/` (tests) and in `dist/about/` (build).
 */
export const ICONS_DIR = fileURLToPath(
  new URL('../../static/services/', import.meta.url),
);

/** Logo of a service whose nodes declare no `serviceInfo`. */
export const DEFAULT_ICON = 'default.png';

export function iconUrl(icon: string): string {
  return `${ICONS_PATH}/${icon}`;
}
