import { isGoogleReturnLink } from '../src/auth/googleSignIn';
import { isServicesReturnLink } from '../src/services/subscribe';

/**
 * Rewrites links opened in the app before the router reads them. The returns from Google
 * (`area://auth/google?…`) and from a service provider (`area://services?…`) are read by the
 * sign-in and the subscription themselves, so they are not screens: stay where the app is, or
 * open the matching screen if the app was not running.
 *
 * @param event.path Link received by the app.
 * @param event.initial `true` if the link started the app.
 * @returns The path to open, or `null` to stay on the current screen.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  if (isGoogleReturnLink(path))
    return initial ? '/' : null;
  if (isServicesReturnLink(path))
    return initial ? '/services' : null;
  return path;
}
