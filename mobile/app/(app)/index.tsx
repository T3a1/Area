import { useState } from 'react';
import { useSession } from '../../src/auth/SessionContext';
import { HomeScreen } from '../../src/screens/HomeScreen';

/**
 * Route `/`, only reachable when signed in. After sign-out, the guard of the
 * root stack goes back to the login screen.
 *
 * @returns The home screen.
 */
export default function HomeRoute() {
  const { serverAddress, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  return (
    <HomeScreen
      serverAddress={serverAddress ?? ''}
      signingOut={signingOut}
      onSignOut={async () => {
        setSigningOut(true);
        await signOut();
      }}
    />
  );
}
