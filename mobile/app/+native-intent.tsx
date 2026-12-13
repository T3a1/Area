import { isGoogleReturnLink } from '../src/auth/googleSignIn';

/**
 * Rewrites links opened in the app before the router reads them. The return from Google
 * (`area://auth/google?…`) is read by the sign-in itself, so it is not a screen: stay where the
 * app is, or open the start screen if the app was not running.
 *
 * @param event.path Link received by the app.
 * @param event.initial `true` if the link started the app.
 * @returns The path to open, or `null` to stay on the current screen.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (isGoogleReturnLink(path))
    return initial ? '/' : null;
  return path;
}
