import { router, useLocalSearchParams } from 'expo-router';
import { useSession } from '../src/auth/SessionContext';
import { LoginScreen } from '../src/screens/LoginScreen';

/**
 * Route `/login?email=…`. Once signed in, the guard of the root stack opens the home screen.
 *
 * @returns The login screen, or nothing if no server is set.
 */
export default function LoginRoute() {
  const { api, serverAddress, signIn } = useSession();
  const { email } = useLocalSearchParams<{ email?: string }>();
  if (api === null || serverAddress === null)
    return null;
  return (
    <LoginScreen
      // A new email in the URL (back from "check your inbox") refills the form.
      key={email ?? ''}
      api={api}
      serverAddress={serverAddress}
      initialEmail={email}
      onLoggedIn={signIn}
      onGoToRegister={() => router.push('/register')}
      onChangeServer={() => router.push('/server')}
    />
  );
}
