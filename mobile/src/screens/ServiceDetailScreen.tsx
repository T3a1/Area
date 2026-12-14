import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ApiClient } from '../api/client';
import { AppButton } from '../components/AppButton';
import { BackButton } from '../components/BackButton';
import { ErrorMessage } from '../components/ErrorMessage';
import { Screen } from '../components/Screen';
import { cardStatus } from '../components/ServiceCard';
import { ServiceLogo } from '../components/ServiceLogo';
import { format, strings } from '../i18n';
import { loadServiceCatalog, type ServiceEntry } from '../services/catalog';
import { logoUri } from '../services/logo';
import { subscribeService, unsubscribeService } from '../services/subscribe';
import { cardColors, colors, fontFamily, fontWeight, spacing } from '../theme';

/** Action or reaction of a service, as `GET /about.json` describes it. */
type Node = ServiceEntry['actions'][number];

type Props = {
  api: ApiClient;
  /** Address of the server, to load the logo from. */
  serverAddress: string;
  /** Session token, sent with the logo request: the server protects it. */
  token: string;
  /** Id of the service to show, e.g. `github`. */
  name: string;
  onBack: () => void;
};

/** State of the screen. `index` is the position of the service in the grid, for its color. */
type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; service: ServiceEntry; index: number };

/**
 * Screen of one service: a colored header with its logo, name and connection status, then the
 * actions and reactions it offers. A service that needs an account and is not connected has a
 * "Connect" button: it opens the provider in a Custom Tab, then shows the new status.
 *
 * @param props.api Client of the configured server, with the session token.
 * @param props.serverAddress Address of the configured server.
 * @param props.token Session token, for the logo request.
 * @param props.name Id of the service.
 * @param props.onBack Called by the back button.
 * @returns The service screen.
 */
export function ServiceDetailScreen({ api, serverAddress, token, name, onBack }: Props) {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const insets = useSafeAreaInsets();
  const logoHeaders = useMemo(() => ({ Authorization: `Bearer ${token}` }), [token]);

  /**
   * Loads the services, then picks the one to show.
   *
   * @returns The new state of the screen.
   */
  const fetchService = useCallback(async (): Promise<LoadState> => {
    const result = await loadServiceCatalog(api);
    if (result.type === 'error')
      return { status: 'error', message: result.message };
    const index = result.services.findIndex((s) => s.name === name);
    return index === -1
      ? { status: 'error', message: strings.serviceNotFound }
      : { status: 'ready', service: result.services[index], index };
  }, [api, name]);

  /** First load, and retry after it failed. */
  const loadService = useCallback(async () => {
    setLoad({ status: 'loading' });
    setLoad(await fetchService());
  }, [fetchService]);

  useEffect(() => {
    void loadService();
  }, [loadService]);

  /** Connects the account, then loads the service again to show its new status. */
  const connect = async () => {
    setConnecting(true);
    setConnectError(null);
    const result = await subscribeService(api, name);
    if (result.type === 'connected')
      setLoad(await fetchService());
    else if (result.type === 'error')
      setConnectError(result.message);
    setConnecting(false);
  };

  /** Disconnects the account, then loads the service again to show its new status. */
  const disconnect = async () => {
    setDisconnecting(true);
    setConnectError(null);
    const result = await unsubscribeService(api, name);
    if (result.type === 'disconnected')
      setLoad(await fetchService());
    else
      setConnectError(result.message);
    setDisconnecting(false);
  };

  if (load.status !== 'ready') {
    return (
      <Screen>
        <BackButton onPress={onBack} />
        {load.status === 'loading' ? (
          <ActivityIndicator
            style={styles.center}
            size="large"
            color={colors.primary}
            accessibilityLabel={strings.loading}
          />
        ) : (
          <View style={styles.center}>
            <ErrorMessage>{load.message}</ErrorMessage>
            <AppButton title={strings.retry} onPress={() => void loadService()} />
          </View>
        )}
      </Screen>
    );
  }

  const { service, index } = load;
  const status = cardStatus(service);
  const background = cardColors[index % cardColors.length];
  return (
    <Screen style={styles.screen} edges={['right', 'bottom', 'left']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View
          style={[styles.header, { paddingTop: insets.top + spacing.l, backgroundColor: background }]}
        >
          <BackButton onPress={onBack} />
          <View style={styles.identity}>
            <ServiceLogo
              name={service.display_name}
              uri={logoUri(serverAddress, service.icon_url)}
              headers={logoHeaders}
              size="large"
            />
            <View style={styles.titleBlock}>
              <Text style={styles.title} accessibilityRole="header">
                {service.display_name}
              </Text>
              {status !== null && (
                <View style={[styles.badge, service.connected ? styles.badgeOn : styles.badgeOff]}>
                  <Text
                    style={[
                      styles.badgeText,
                      service.connected ? styles.badgeTextOn : styles.badgeTextOff,
                    ]}
                  >
                    {status}
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>
        <NodeSection title={strings.serviceActions} nodes={service.actions} />
        <NodeSection title={strings.serviceReactions} nodes={service.reactions} />
      </ScrollView>
      {service.needs_subscription && (
        <View style={styles.footer}>
          {connectError !== null && <ErrorMessage>{connectError}</ErrorMessage>}
          {service.connected ? (
            <AppButton
              variant="outline"
              title={format(strings.serviceDisconnect, { service: service.display_name })}
              onPress={() => void disconnect()}
              loading={disconnecting}
            />
          ) : (
            <AppButton
              title={format(strings.serviceConnect, { service: service.display_name })}
              onPress={() => void connect()}
              loading={connecting}
            />
          )}
        </View>
      )}
    </Screen>
  );
}

/**
 * A titled list of actions or reactions. Not shown when the list is empty.
 *
 * @param props.title Section title, e.g. "Actions".
 * @param props.nodes Actions or reactions of the service.
 * @returns The section, or nothing.
 */
function NodeSection({ title, nodes }: { title: string; nodes: readonly Node[] }) {
  if (nodes.length === 0)
    return null;
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      {nodes.map((node) => (
        <View key={node.name} style={styles.node}>
          <Text style={styles.nodeName}>{node.display_name}</Text>
          <Text style={styles.nodeDescription}>{node.description}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0, gap: 0 },
  center: { flex: 1, justifyContent: 'center', gap: spacing.m },
  content: { paddingBottom: spacing.xl, gap: 18 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 22,
    gap: 18,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  titleBlock: { flex: 1, gap: spacing.xs, alignItems: 'flex-start' },
  title: { color: colors.text, fontFamily, fontSize: 30, fontWeight: fontWeight.heavy, letterSpacing: -1 },
  badge: { height: 26, paddingHorizontal: 10, borderRadius: 13, justifyContent: 'center' },
  badgeOn: { backgroundColor: colors.background },
  badgeOff: { backgroundColor: colors.primary },
  badgeText: { fontFamily, fontSize: 12, fontWeight: fontWeight.heavy },
  badgeTextOn: { color: colors.success },
  badgeTextOff: { color: colors.onPrimary },
  section: { paddingHorizontal: 20, gap: 10 },
  sectionTitle: { color: colors.text, fontFamily, fontSize: 12, fontWeight: fontWeight.heavy, letterSpacing: 1 },
  node: {
    paddingVertical: 14,
    paddingHorizontal: spacing.l,
    gap: 2,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  nodeName: { color: colors.text, fontFamily, fontSize: 16, fontWeight: fontWeight.bold },
  nodeDescription: { color: colors.textSecondary, fontFamily, fontSize: 13 },
  footer: { paddingHorizontal: 20, paddingTop: spacing.m, paddingBottom: spacing.l, gap: spacing.m },
});
