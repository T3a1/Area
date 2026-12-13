import { router, useLocalSearchParams } from 'expo-router';
import { VerifyEmailScreen } from '../src/screens/VerifyEmailScreen';

/**
 * Route `/verify-email?email=…`, shown after registration.
 *
 * @returns The "check your inbox" screen.
 */
export default function VerifyEmailRoute() {
  const { email = '' } = useLocalSearchParams<{ email?: string }>();
  return (
    <VerifyEmailScreen
      email={email}
      onGoToLogin={() => router.dismissTo({ pathname: '/login', params: { email } })}
      onChangeEmail={() => router.back()}
    />
  );
}
