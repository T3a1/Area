import { router, useLocalSearchParams } from 'expo-router';
import { useSession } from '../../src/auth/SessionContext';
import { ServiceDetailScreen } from '../../src/screens/ServiceDetailScreen';

/**
 * Route `/service/<id>`, e.g. `/service/github`: the screen of one service, above the tabs.
 *
 * @returns The service screen, or nothing while the client does not exist.
 */
export default function ServiceRoute() {
  const { api, serverAddress, session } = useSession();
  const { name } = useLocalSearchParams<{ name: string }>();
  if (api === null || serverAddress === null || session === null)
    return null;
  return (
    <ServiceDetailScreen
      // Another service in the URL starts a fresh screen.
      key={name}
      api={api}
      serverAddress={serverAddress}
      token={session.token}
      name={name}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/services'))}
    />
  );
}
