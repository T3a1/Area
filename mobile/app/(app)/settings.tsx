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
 * @returns The settings screen, or nothing while no server is set.
 */
export default function SettingsRoute() {
  const { serverAddress, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  if (serverAddress === null)
    return null;
  return (
    <SettingsScreen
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
