import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SessionProvider, useSession } from '../src/auth/SessionContext';
import { colors } from '../src/theme';

/**
 * Root of the app: shares the session, then shows the screens the user may open.
 *
 * @returns The provider and the root stack.
 */
export default function RootLayout() {
  return (
    <SessionProvider>
      <RootStack />
      <StatusBar style="dark" />
    </SessionProvider>
  );
}

/**
 * Stack of screens, guarded by the session state. When a guard turns false,
 * Expo Router leaves the screen for the first one still allowed, in the order below.
 *
 * @returns A spinner while storage is read, then the stack.
 */
function RootStack() {
  const { ready, serverAddress, session } = useSession();
  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }
  const signedIn = serverAddress !== null && session !== null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: styles.content }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(app)" />
        <Stack.Screen name="service/[name]" />
      </Stack.Protected>
      <Stack.Protected guard={serverAddress !== null && !signedIn}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="verify-email" />
      </Stack.Protected>
      <Stack.Screen name="server" />
    </Stack>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { backgroundColor: colors.background },
});
