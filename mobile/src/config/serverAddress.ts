import AsyncStorage from '@react-native-async-storage/async-storage';

export const SERVER_ADDRESS_KEY = 'area.serverAddress';

// scheme://host[:port][/path]. The host is a name, an IPv4 address or a bracketed IPv6 address.
// A regular expression, not `URL`: Hermes does not implement `URL` fully (ADR-0009).
const ADDRESS = /^https?:\/\/(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:.]+\])(?::(\d{1,5}))?(?:\/[^\s?#]*)?$/i;

/**
 * Returns the address in the form the app stores (trimmed, without trailing slashes),
 * or null if it is not an http:// or https:// address.
 */
export function normalizeServerAddress(input: string): string | null {
  const address = input.trim().replace(/\/+$/, '');
  const match = ADDRESS.exec(address);
  if (!match)
    return null;
  const port = match[1];
  if (port !== undefined && (Number(port) < 1 || Number(port) > 65535))
    return null;
  return address;
}

/**
 * Loads the server address from storage.
 * @returns The server address, or null if it is not set.
 */
export async function loadServerAddress(): Promise<string | null> {
  return AsyncStorage.getItem(SERVER_ADDRESS_KEY);
}

/**
 * Saves the server address to storage.
 * @param address The server address to save.
 */
export async function saveServerAddress(address: string): Promise<void> {
  await AsyncStorage.setItem(SERVER_ADDRESS_KEY, address);
}
