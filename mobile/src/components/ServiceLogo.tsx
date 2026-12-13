import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, fontWeight } from '../theme';

/** Test id of the logo image. */
export const LOGO_TEST_ID = 'service-logo';

type Props = {
  /** Human name of the service, e.g. `GitHub`; gives the initials. */
  name: string;
  /** Full address of the logo, or `null` when the server gave none. */
  uri: string | null;
  /** Headers sent with the image request, e.g. the session token. */
  headers?: Record<string, string>;
};

/**
 * Logo of a service in a light rounded tile. Shows the initials of the service name while
 * there is no logo or when it cannot be loaded.
 *
 * @param props.name Human name of the service.
 * @param props.uri Address of the logo image.
 * @param props.headers Headers of the image request.
 * @returns A 40 dp tile, hidden from screen readers (the card says the rest).
 */
export function ServiceLogo({ name, uri, headers }: Props) {
  const [failed, setFailed] = useState(false);
  return (
    <View style={styles.tile} importantForAccessibility="no-hide-descendants">
      {uri !== null && !failed ? (
        <Image
          testID={LOGO_TEST_ID}
          source={{ uri, headers }}
          style={styles.image}
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={styles.initials}>{initials(name)}</Text>
      )}
    </View>
  );
}

/**
 * Two letters for a service: its first two capitals (`GitHub` → `GH`), otherwise its first
 * two letters (`Gmail` → `GM`).
 *
 * @param name Human name of the service.
 * @returns Up to two uppercase letters.
 */
export function initials(name: string): string {
  const capitals = name.match(/[A-Z]/g) ?? [];
  return (capitals.length >= 2 ? capitals.join('') : name).slice(0, 2).toUpperCase();
}

const TILE = 40;

const styles = StyleSheet.create({
  tile: {
    width: TILE,
    height: TILE,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
  },
  image: { width: 26, height: 26, resizeMode: 'contain' },
  initials: { color: colors.text, fontSize: fontSize.s, fontWeight: fontWeight.heavy },
});
