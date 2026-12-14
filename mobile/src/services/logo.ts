/**
 * Full address of a service logo. The server gives a path on itself, such as
 * `/static/services/github.png`; an address that is already full is kept.
 *
 * @param serverAddress Address of the configured server, with or without trailing slash.
 * @param iconUrl `icon_url` of the service, from `GET /about.json`.
 * @returns The address to load the logo from.
 */
export function logoUri(serverAddress: string, iconUrl: string): string {
  if (/^https?:\/\//.test(iconUrl))
    return iconUrl;
  return `${serverAddress.replace(/\/+$/, '')}/${iconUrl.replace(/^\/+/, '')}`;
}
