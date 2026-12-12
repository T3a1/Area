import { router, useLocalSearchParams } from 'expo-router';
import { useSession } from '../src/auth/SessionContext';
import { RegisterScreen } from '../src/screens/RegisterScreen';

/**
 * Route `/register?email=…`.
 *
 * @returns The register screen, or nothing if no server is set.
 */
export default function RegisterRoute() {
  const { api } = useSession();
  const { email } = useLocalSearchParams<{ email?: string }>();
  if (api === null)
    return null;
  return (
    <RegisterScreen
      api={api}
      initialEmail={email}
      onRegistered={(address) =>
        router.push({ pathname: '/verify-email', params: { email: address } })
      }
      onGoToLogin={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
    />
  );
}
