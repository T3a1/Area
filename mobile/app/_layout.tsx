import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { SessionProvider, useSession } from '../src/auth/SessionContext';
import { colors } from '../src/theme';

// Keep the native splash screen until the session is read,
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 200, fade: true });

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
 * @returns An ink screen under the native splash while storage is read, then the stack.
 */
function RootStack() {
  const { ready, serverAddress, session } = useSession();
  useEffect(() => {
    if (ready) {
      SplashScreen.hide();
    }
  }, [ready]);
  if (!ready) {
    return <View style={styles.loading} />;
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
  loading: { flex: 1, backgroundColor: colors.ink },
  content: { backgroundColor: colors.background },
});
