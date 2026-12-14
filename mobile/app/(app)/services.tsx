import { router } from 'expo-router';
import { useSession } from '../../src/auth/SessionContext';
import { ServicesScreen } from '../../src/screens/ServicesScreen';

/**
 * Route `/services`, the services tab of the signed-in user.
 *
 * @returns The services screen, or nothing while the client does not exist.
 */
export default function ServicesRoute() {
  const { api, serverAddress, session } = useSession();
  if (api === null || serverAddress === null || session === null)
    return null;
  return (
    <ServicesScreen
      api={api}
      serverAddress={serverAddress}
      token={session.token}
      onOpenService={(name) => router.push({ pathname: '/service/[name]', params: { name } })}
    />
  );
}
