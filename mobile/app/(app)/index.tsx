import { useSession } from '../../src/auth/SessionContext';
import { WorkflowsScreen } from '../../src/screens/WorkflowsScreen';

/**
 * Route `/`, the first tab of the signed-in user: their workflows.
 *
 * @returns The workflows screen, or nothing while the client does not exist.
 */
export default function WorkflowsRoute() {
  const { api, serverAddress, session } = useSession();
  if (api === null || serverAddress === null || session === null)
    return null;
  return <WorkflowsScreen api={api} serverAddress={serverAddress} token={session.token} />;
}
