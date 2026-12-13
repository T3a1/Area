import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, fontWeight, radius } from '../theme';
import type { Workflow } from '../workflows/describe';
import { ServiceLogo } from './ServiceLogo';
import { Toggle } from './Toggle';

/** Card colors, used in turn down the list. */
const CARD_COLORS = [colors.violet, colors.yellow, colors.mint, colors.pink, colors.blue];

type Props = {
  workflow: Workflow;
  /** Position in the list, picks the card color. */
  index: number;
  /** Logo of the trigger service: its human name and the image address, if any. */
  logo: { name: string; uri: string | null; headers?: Record<string, string> };
  /** Status line under the name, e.g. `12 min ago` or `paused`. */
  status: string;
  /** `true` while the enable / disable request runs. */
  saving: boolean;
  onToggle: (enabled: boolean) => void;
};

/**
 * Card of a workflow: trigger service logo and on/off switch at the top, then the name, then
 * the status of the last run. A disabled workflow has a grey card.
 *
 * @param props.workflow Workflow to show.
 * @param props.index Position in the list.
 * @param props.logo Logo of the trigger service.
 * @param props.status Status line.
 * @param props.saving Disables the switch while the server answers.
 * @param props.onToggle Called with the wanted state when the switch is pressed.
 * @returns A `View` that fills the width it is given.
 */
export function WorkflowCard({ workflow, index, logo, status, saving, onToggle }: Props) {
  const background = workflow.enabled ? CARD_COLORS[index % CARD_COLORS.length] : colors.surface;
  return (
    <View style={[styles.card, { backgroundColor: background }]}>
      <View style={styles.top}>
        <ServiceLogo name={logo.name} uri={logo.uri} headers={logo.headers} />
        <Toggle
          label={workflow.name}
          value={workflow.enabled}
          onChange={onToggle}
          disabled={saving}
        />
      </View>
      <Text style={styles.name}>{workflow.name}</Text>
      <Text style={styles.status}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 176,
    padding: 14,
    gap: 10,
    justifyContent: 'space-between',
    borderRadius: radius.xl,
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { color: colors.text, fontSize: fontSize.l, fontWeight: fontWeight.heavy, lineHeight: 22 },
  status: { color: colors.textSecondary, fontSize: fontSize.xs },
});
