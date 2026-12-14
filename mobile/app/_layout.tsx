import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SessionProvider, useSession } from '../src/auth/SessionContext';
import StartupAnimation from '../src/components/StartupAnimation';
import { colors } from '../src/theme';

// Keep the native splash screen until the startup animation
// draws the same frame, then fade it out under the animation.
SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 200, fade: true });

const hideSplash = () => SplashScreen.hide();

/**
 * Root of the app: shares the session, then shows the screens the user may open.
 *
 * @returns The provider, the root stack and, at launch, the startup animation over it.
 */
export default function RootLayout() {
  const [starting, setStarting] = useState(true);
  const finish = useCallback(() => setStarting(false), []);
  return (
    <SessionProvider>
      <View style={styles.root}>
        <RootStack />
        {starting && <Startup onFinish={finish} />}
      </View>
      <StatusBar style={starting ? 'light' : 'dark'} />
    </SessionProvider>
  );
}

/**
 * Startup animation, told when the session is read.
 *
 * @returns The animation overlay.
 */
function Startup({ onFinish }: { onFinish: () => void }) {
  const { ready } = useSession();
  return <StartupAnimation ready={ready} onShown={hideSplash} onFinish={onFinish} />;
}

/**
 * Stack of screens, guarded by the session state. When a guard turns false,
 * Expo Router leaves the screen for the first one still allowed, in the order below.
 *
 * @returns An ink screen under the startup animation while storage is read, then the stack.
 */
function RootStack() {
  const { ready, serverAddress, session } = useSession();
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
  root: { flex: 1 },
  loading: { flex: 1, backgroundColor: colors.ink },
  content: { backgroundColor: colors.background },
});
