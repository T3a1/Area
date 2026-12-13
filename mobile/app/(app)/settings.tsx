import Constants from 'expo-constants';
import { useState } from 'react';
import { useSession } from '../../src/auth/SessionContext';
import { SettingsScreen } from '../../src/screens/SettingsScreen';

/** Version from `app.json`, embedded in the APK at build time. */
const VERSION = Constants.expoConfig?.version ?? '?';

/**
 * Route `/settings`, a tab of the signed-in user. After sign-out, the guard of the root stack
 * goes back to the login screen.
 *
 * @returns The settings screen, or nothing while the client does not exist.
 */
export default function SettingsRoute() {
  const { api, serverAddress, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  if (api === null || serverAddress === null)
    return null;
  return (
    <SettingsScreen
      api={api}
      serverAddress={serverAddress}
      version={VERSION}
      signingOut={signingOut}
      onSignOut={async () => {
        setSigningOut(true);
        await signOut();
      }}
    />
  );
}
