import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, fontSize, fontWeight } from '../theme';

/** Test id of the logo image. */
export const LOGO_TEST_ID = 'service-logo';

type Props = {
  /** Human name of the service, e.g. `GitHub`; gives the initials. */
  name: string;
  /** Full address of the logo, or `null` when the server gave none. */
  uri: string | null;
  /** Headers sent with the image request, e.g. the session token. */
  headers?: Record<string, string>;
  /** `large` for the header of the service screen; `medium` (cards) by default. */
  size?: 'medium' | 'large';
};

/**
 * Logo of a service in a light rounded tile. Shows the initials of the service name while
 * there is no logo or when it cannot be loaded.
 *
 * @param props.name Human name of the service.
 * @param props.uri Address of the logo image.
 * @param props.headers Headers of the image request.
 * @param props.size Size of the tile.
 * @returns A 40 dp tile (60 dp when large), hidden from screen readers (the screen says the rest).
 */
export function ServiceLogo({ name, uri, headers, size = 'medium' }: Props) {
  const [failed, setFailed] = useState(false);
  const large = size === 'large';
  return (
    <View style={[styles.tile, large && styles.tileLarge]} importantForAccessibility="no-hide-descendants">
      {uri !== null && !failed ? (
        <Image
          testID={LOGO_TEST_ID}
          source={{ uri, headers }}
          style={[styles.image, large && styles.imageLarge]}
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={[styles.initials, large && styles.initialsLarge]}>{initials(name)}</Text>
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
  tileLarge: { width: 60, height: 60, borderRadius: 18, backgroundColor: colors.background },
  image: { width: 26, height: 26, resizeMode: 'contain' },
  imageLarge: { width: 38, height: 38 },
  initials: { color: colors.text, fontFamily, fontSize: fontSize.s, fontWeight: fontWeight.heavy },
  initialsLarge: { fontFamily, fontSize: 20 },
});
