import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, fontWeight, radius, spacing } from '../theme';
import type { Workflow } from '../workflows/describe';
import { Toggle } from './Toggle';

/** Card colors, used in turn down the list. */
const CARD_COLORS = [colors.violet, colors.yellow, colors.mint, colors.pink, colors.blue];

type Props = {
  workflow: Workflow;
  /** Position in the list, picks the card color. */
  index: number;
  /** `true` while the enable / disable request runs. */
  saving: boolean;
  onToggle: (enabled: boolean) => void;
};

/**
 * Card of a workflow: name on the left, on/off switch on the right. A disabled workflow has a grey card.
 *
 * @param props.workflow Workflow to show.
 * @param props.index Position in the list.
 * @param props.saving Disables the switch while the server answers.
 * @param props.onToggle Called with the wanted state when the switch is pressed.
 * @returns A full-width `View`.
 */
export function WorkflowCard({ workflow, index, saving, onToggle }: Props) {
  const background = workflow.enabled ? CARD_COLORS[index % CARD_COLORS.length] : colors.surface;
  return (
    <View style={[styles.card, { backgroundColor: background }]}>
      <Text style={styles.name}>{workflow.name}</Text>
      <Toggle
        label={workflow.name}
        value={workflow.enabled}
        onChange={onToggle}
        disabled={saving}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    padding: spacing.l,
    borderRadius: radius.xl,
  },
  name: { flex: 1, color: colors.text, fontSize: fontSize.l, fontWeight: fontWeight.heavy },
});
