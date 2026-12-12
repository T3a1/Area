import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createApiClient, type ApiClient } from '../api/client';
import { loadServerAddress } from '../config/serverAddress';
import { clearSession, loadSession, type Session } from './session';

/** What every screen can read and do about the server and the session. */
export type SessionState = {
  /** `false` until the address and the session are read from storage. */
  ready: boolean;
  serverAddress: string | null;
  session: Session | null;
  /** Client of the configured server, or `null` when no address is set. */
  api: ApiClient | null;
  /** Uses a new server address (already saved); signs out if it changed. */
  setServerAddress: (address: string) => Promise<void>;
  /** Uses a session already saved by the login screen. */
  signIn: (session: Session) => void;
  /** Tells the server, then forgets the session even if the server cannot be reached. */
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

type Props = { children: ReactNode };

/**
 * Loads the server address and the session at startup and shares them with every screen.
 * A 401 on an authenticated request forgets the session, so the app goes back to login.
 *
 * @param props.children The app.
 * @returns A context provider around `children`.
 */
export function SessionProvider({ children }: Props) {
  const [ready, setReady] = useState(false);
  const [serverAddress, setAddress] = useState<string | null>(null);
  const [session, setSessionState] = useState<Session | null>(null);
  // Read by the API client before each request, without recreating the client.
  const tokenRef = useRef<string | null>(null);

  /**
   * Changes the session and the token the client sends. The token is set at once, not in an
   * effect: the screen opened by the new session sends its first request before the effects of
   * this provider run.
   *
   * @param next New session, or `null` when signed out.
   */
  const setSession = useCallback((next: Session | null) => {
    tokenRef.current = next?.token ?? null;
    setSessionState(next);
  }, []);

  useEffect(() => {
    Promise.all([loadServerAddress(), loadSession()])
      .then(([address, stored]) => {
        setAddress(address);
        setSession(stored);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [setSession]);

  /** Forgets the session, in storage and in memory. */
  const forgetSession = useCallback(async () => {
    setSession(null);
    await clearSession().catch(() => {});
  }, [setSession]);

  const api = useMemo(
    () =>
      serverAddress === null
        ? null
        : createApiClient(serverAddress, () => tokenRef.current, {
            onUnauthorized: () => void forgetSession(),
          }),
    [serverAddress, forgetSession],
  );

  const setServerAddress = useCallback(
    async (address: string) => {
      if (address !== serverAddress)
        await forgetSession();
      setAddress(address);
    },
    [serverAddress, forgetSession],
  );

  const signOut = useCallback(async () => {
    const token = tokenRef.current;
    try {
      if (api !== null && token !== null) {
        // The contract lists the header as a parameter; the client middleware sets the same value.
        await api.POST('/auth/logout', {
          params: { header: { authorization: `Bearer ${token}` } },
          parseAs: 'text',
        });
      }
    } catch {
      // Server unreachable: the local session is forgotten anyway.
    }
    await forgetSession();
  }, [api, forgetSession]);

  const value = useMemo(
    () => ({ ready, serverAddress, session, api, setServerAddress, signIn: setSession, signOut }),
    [ready, serverAddress, session, api, setServerAddress, setSession, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

/**
 * Reads the shared server and session state.
 *
 * @returns The state of the nearest `SessionProvider`.
 * @throws If called outside a `SessionProvider`.
 */
export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (value === null)
    throw new Error('useSession must be used inside a SessionProvider');
  return value;
}
