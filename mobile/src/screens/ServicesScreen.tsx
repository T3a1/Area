import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import type { ApiClient } from '../api/client';
import { AppButton } from '../components/AppButton';
import { ErrorMessage } from '../components/ErrorMessage';
import { Screen } from '../components/Screen';
import { ServiceCard } from '../components/ServiceCard';
import { strings } from '../i18n';
import { loadServiceCatalog, type ServiceEntry } from '../services/catalog';
import { logoUri } from '../services/logo';
import { colors, fontFamily, fontSize, fontWeight, spacing } from '../theme';

/** Test id of the grid. */
export const GRID_TEST_ID = 'services-grid';

type Props = {
  api: ApiClient;
  /** Address of the server, to load the service logos from. */
  serverAddress: string;
  /** Session token, sent with the logo requests: the server protects them. */
  token: string;
  /** Opens the screen of a service, by its id. */
  onOpenService: (name: string) => void;
};

/** State of the first load (pull-to-refresh keeps the grid on screen). */
type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; services: ServiceEntry[] };

/**
 * Lists the services of the server as a grid of cards, each with whether the user has
 * connected an account to it. Coming back to the tab (e.g. after connecting a service) loads
 * them again, without a spinner.
 *
 * @param props.api Client of the configured server, with the session token.
 * @param props.serverAddress Address of the configured server.
 * @param props.token Session token, for the logo requests.
 * @param props.onOpenService Called with the service id when a card is pressed.
 * @returns The services screen.
 */
export function ServicesScreen({ api, serverAddress, token, onOpenService }: Props) {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const cardWidth = (width - 2 * spacing.l - GAP) / 2;
  const logoHeaders = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);
  /** `true` once the first load has started: later focuses update quietly. */
  const started = useRef(false);

  /** First load, and retry after it failed. */
  const loadFirst = useCallback(async () => {
    setLoad({ status: 'loading' });
    const result = await loadServiceCatalog(api);
    setLoad(
      result.type === 'success'
        ? { status: 'ready', services: result.services }
        : { status: 'error', message: result.message },
    );
  }, [api]);

  /**
   * Loads the services again, keeping the grid on screen.
   *
   * @returns `null` on success, otherwise the error message.
   */
  const update = useCallback(async (): Promise<string | null> => {
    const result = await loadServiceCatalog(api);
    if (result.type === 'error')
      return result.message;
    setLoad({ status: 'ready', services: result.services });
    return null;
  }, [api]);

  useFocusEffect(
    useCallback(() => {
      if (!started.current) {
        started.current = true;
        void loadFirst();
      } else {
        void update();
      }
    }, [loadFirst, update]),
  );

  /** Pull-to-refresh: on failure the grid stays and the error is shown above it. */
  const refresh = async () => {
    setRefreshing(true);
    setRefreshError(null);
    setRefreshError(await update());
    setRefreshing(false);
  };

  return (
    <Screen style={styles.screen} edges={['top', 'right', 'left']}>
      <Text style={styles.title} accessibilityRole="header">
        {strings.servicesTitle}
      </Text>
      {refreshError !== null && <ErrorMessage>{refreshError}</ErrorMessage>}
      {load.status === 'loading' && (
        <ActivityIndicator
          style={styles.center}
          size="large"
          color={colors.primary}
          accessibilityLabel={strings.loading}
        />
      )}
      {load.status === 'error' && (
        <View style={styles.center}>
          <ErrorMessage>{load.message}</ErrorMessage>
          <AppButton title={strings.retry} onPress={() => void loadFirst()} />
        </View>
      )}
      {load.status === 'ready' && (
        <FlatList
          data={load.services}
          keyExtractor={(s) => s.name}
          numColumns={2}
          contentContainerStyle={styles.list}
          columnWrapperStyle={styles.row}
          testID={GRID_TEST_ID}
          refreshing={refreshing}
          onRefresh={refresh}
          renderItem={({ item, index }) => (
            <View style={{ width: cardWidth }}>
              <ServiceCard
                service={item}
                index={index}
                logoUri={logoUri(serverAddress, item.icon_url)}
                logoHeaders={logoHeaders}
                onPress={() => onOpenService(item.name)}
              />
            </View>
          )}
        />
      )}
    </Screen>
  );
}

/** Space between two cards, as in the mockup (dp). */
const GAP = 10;

const styles = StyleSheet.create({
  screen: { paddingHorizontal: spacing.l, paddingBottom: 0 },
  title: {
    color: colors.text,
    fontFamily,
    fontSize: fontSize.xxxl,
    fontWeight: fontWeight.heavy,
    letterSpacing: -1,
    paddingHorizontal: spacing.xs,
  },
  center: { flex: 1, justifyContent: 'center', gap: spacing.m },
  list: { gap: GAP, paddingBottom: spacing.xl, flexGrow: 1 },
  row: { gap: GAP },
});
