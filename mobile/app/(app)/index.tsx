import { useState } from 'react';
import { useSession } from '../../src/auth/SessionContext';
import { WorkflowsScreen } from '../../src/screens/WorkflowsScreen';

/**
 * Route `/`, only reachable when signed in: the user's workflows. After sign-out, the guard of
 * the root stack goes back to the login screen.
 *
 * @returns The workflows screen, or nothing while the client does not exist.
 */
export default function WorkflowsRoute() {
  const { api, serverAddress, session, signOut } = useSession();
  const [signingOut, setSigningOut] = useState(false);
  if (api === null || serverAddress === null || session === null)
    return null;
  return (
    <WorkflowsScreen
      api={api}
      serverAddress={serverAddress}
      token={session.token}
      signingOut={signingOut}
      onSignOut={async () => {
        setSigningOut(true);
        await signOut();
      }}
    />
  );
}
