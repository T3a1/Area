// The server the web client talks to, chosen on the login page as the mobile app does. Kept in
// localStorage; without it the client uses its build default (VITE_API_URL, or /api behind Caddy).

const storageKey = 'area.serverAddress'

// Trimmed, without trailing slashes, or null when it is not an http(s) address with no query.
export function normalizeServerAddress(input: string): string | null {
  const value = input.trim().replace(/\/+$/, '')
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.search || url.hash || url.username || url.password) return null
  return `${url.origin}${url.pathname}`.replace(/\/+$/, '')
}

// localStorage can throw (private mode, blocked storage): the default server is then used.
export function readServerAddress(): string | null {
  try {
    return normalizeServerAddress(localStorage.getItem(storageKey) ?? '')
  } catch {
    return null
  }
}

// null goes back to the default server.
export function saveServerAddress(address: string | null): void {
  if (address === null) localStorage.removeItem(storageKey)
  else localStorage.setItem(storageKey, address)
}

// What to show the user: the host of a full address, the page's own host for /api.
export function serverHost(base: string, pageOrigin: string): string {
  return new URL(base, pageOrigin).host
}
