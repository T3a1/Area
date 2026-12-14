import { Pressable, StyleSheet, Text, View } from 'react-native';
import { plural, strings } from '../i18n';
import type { ServiceEntry } from '../services/catalog';
import { cardColors, colors, fontFamily, fontWeight } from '../theme';
import { ServiceLogo } from './ServiceLogo';

type Props = {
  service: ServiceEntry;
  /** Position in the grid, picks the card color. */
  index: number;
  /** Full address of the logo. */
  logoUri: string;
  /** Headers of the logo request, e.g. the session token. */
  logoHeaders?: Record<string, string>;
  /** Called when the card is pressed: opens the service screen. */
  onPress: () => void;
};

/**
 * Card of a service in the services grid: logo and connection badge at the top, then the
 * name and how many actions and reactions it offers. Only a service that needs an account has
 * a badge: "Connected", or "To connect" in black.
 *
 * @param props.service Service to show, with its connection status.
 * @param props.index Position in the grid.
 * @param props.logoUri Address of the logo.
 * @param props.logoHeaders Headers of the logo request.
 * @param props.onPress Called when the card is pressed.
 * @returns A button that fills the width it is given, announced with its name, status and counts.
 */
export function ServiceCard({ service, index, logoUri, logoHeaders, onPress }: Props) {
  const status = cardStatus(service);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[service.display_name, status, serviceCounts(service)]
        .filter((part) => part !== null)
        .join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: cardColors[index % cardColors.length] },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.top}>
        <ServiceLogo name={service.display_name} uri={logoUri} headers={logoHeaders} />
        {status !== null && (
          <View style={[styles.badge, service.connected ? styles.badgeOn : styles.badgeOff]}>
            <Text style={[styles.badgeText, !service.connected && styles.badgeTextOff]}>
              {status}
            </Text>
          </View>
        )}
      </View>
      <View style={styles.bottom}>
        <Text style={styles.name}>{service.display_name}</Text>
        <Text style={styles.counts}>{serviceCounts(service)}</Text>
      </View>
    </Pressable>
  );
}

/**
 * Text of the connection badge.
 *
 * @param service Service with its connection status.
 * @returns "Connected" or "To connect", or `null` for a service that needs no account.
 */
export function cardStatus(
  service: Pick<ServiceEntry, 'needs_subscription' | 'connected'>,
): string | null {
  if (!service.needs_subscription)
    return null;
  return service.connected ? strings.serviceConnected : strings.serviceToConnect;
}

/**
 * Says how many actions and reactions a service offers, e.g. "3 actions · 2 reactions".
 *
 * @param service Service from `GET /about.json`.
 * @returns The counts, in the app language.
 */
export function serviceCounts(service: Pick<ServiceEntry, 'actions' | 'reactions'>): string {
  const actions = plural(service.actions.length, strings.actionCountOne, strings.actionCountOther);
  const reactions = plural(
    service.reactions.length,
    strings.reactionCountOne,
    strings.reactionCountOther,
  );
  return `${actions} · ${reactions}`;
}

const styles = StyleSheet.create({
  card: {
    minHeight: 112,
    padding: 12,
    gap: 8,
    justifyContent: 'space-between',
    borderRadius: 22,
  },
  pressed: { opacity: 0.8 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { height: 24, paddingHorizontal: 9, borderRadius: 12, justifyContent: 'center' },
  badgeOn: { backgroundColor: 'rgba(255, 255, 255, 0.75)' },
  badgeOff: { backgroundColor: colors.primary },
  badgeText: { color: colors.text, fontFamily, fontSize: 11, fontWeight: fontWeight.heavy },
  badgeTextOff: { color: colors.onPrimary },
  bottom: { gap: 2 },
  name: { color: colors.text, fontFamily, fontSize: 16, fontWeight: fontWeight.heavy },
  counts: { color: colors.textSecondary, fontFamily, fontSize: 12, fontWeight: fontWeight.semibold },
});
