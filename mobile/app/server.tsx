import { router } from 'expo-router';
import { useSession } from '../src/auth/SessionContext';
import { ServerAddressScreen } from '../src/screens/ServerAddressScreen';

/**
 * Route `/server`: first screen, and the one the login chip opens to change the server.
 *
 * @returns The server address screen.
 */
export default function ServerRoute() {
  const { serverAddress, setServerAddress } = useSession();
  return (
    <ServerAddressScreen
      initialAddress={serverAddress ?? ''}
      onSaved={async (address) => {
        await setServerAddress(address);
        router.replace('/login');
      }}
    />
  );
}
