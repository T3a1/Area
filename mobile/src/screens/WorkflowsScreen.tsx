import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import type { ApiClient } from '../api/client';
import { AppButton } from '../components/AppButton';
import { ErrorMessage } from '../components/ErrorMessage';
import { Screen } from '../components/Screen';
import { TextLink } from '../components/TextLink';
import { WorkflowCard } from '../components/WorkflowCard';
import { strings } from '../i18n';
import { colors, fontSize, fontWeight, radius, spacing } from '../theme';
import type { Workflow } from '../workflows/describe';

type Props = {
  api: ApiClient;
  signingOut: boolean;
  /** Temporary: sign-out moves to the settings screen with the tab bar. */
  onSignOut: () => void;
};

/** State of the first load (pull-to-refresh keeps the list on screen). */
type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; workflows: Workflow[] };

/**
 * Lists the user's workflows as a column of cards and lets them enable or disable each
 * one. The switch changes at once; if the server refuses or cannot be reached, it goes back and
 * an error is shown.
 *
 * @param props.api Client of the configured server, with the session token.
 * @param props.signingOut `true` while the sign-out request runs.
 * @param props.onSignOut Called by the sign-out link.
 * @returns The workflows screen.
 */
export function WorkflowsScreen({ api, signingOut, onSignOut }: Props) {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [toggleError, setToggleError] = useState<string | null>(null);

  /**
   * Fetches the list and shows it.
   *
   * @returns `null` on success, otherwise the error message to show; the list on screen is kept.
   */
  const fetchWorkflows = useCallback(async (): Promise<string | null> => {
    try {
      const { data } = await api.GET('/workflows');
      if (data === undefined)
        return strings.workflowsLoadFailed;
      setLoad({ status: 'ready', workflows: data });
      return null;
    } catch {
      return strings.serverUnreachable;
    }
  }, [api]);

  /** First load, and retry after it failed. */
  const loadFirst = useCallback(async () => {
    setLoad({ status: 'loading' });
    const message = await fetchWorkflows();
    if (message !== null)
      setLoad({ status: 'error', message });
  }, [fetchWorkflows]);

  useEffect(() => {
    void loadFirst();
  }, [loadFirst]);

  /** Pull-to-refresh: on failure the list stays and the error is shown above it. */
  const refresh = async () => {
    setRefreshing(true);
    setToggleError(null);
    setToggleError(await fetchWorkflows());
    setRefreshing(false);
  };

  /**
   * Replaces one workflow in the list.
   *
   * @param id Workflow id.
   * @param change Returns the new workflow from the current one.
   */
  const updateWorkflow = (id: string, change: (workflow: Workflow) => Workflow) =>
    setLoad((current) =>
      current.status !== 'ready'
        ? current
        : {
            ...current,
            workflows: current.workflows.map((w) => (w.id === id ? change(w) : w)),
          },
    );

  /**
   * Enables or disables a workflow: shows the new state at once, then saves it on the server.
   *
   * @param workflow Workflow whose switch was pressed.
   * @param enabled Wanted state.
   */
  const toggle = async (workflow: Workflow, enabled: boolean) => {
    setToggleError(null);
    setSaving((current) => new Set(current).add(workflow.id));
    updateWorkflow(workflow.id, (w) => ({ ...w, enabled }));
    let failure: string | null = strings.workflowToggleFailed;
    try {
      const path = enabled ? '/workflows/{id}/enable' : '/workflows/{id}/disable';
      const { data } = await api.POST(path, { params: { path: { id: workflow.id } } });
      if (data !== undefined) {
        updateWorkflow(workflow.id, () => data);
        failure = null;
      }
    } catch {
      failure = strings.serverUnreachable;
    }
    if (failure !== null) {
      updateWorkflow(workflow.id, (w) => ({ ...w, enabled: !enabled }));
      setToggleError(failure);
    }
    setSaving((current) => {
      const next = new Set(current);
      next.delete(workflow.id);
      return next;
    });
  };

  return (
    <Screen style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {strings.workflowsTitle}
        </Text>
        {signingOut ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <TextLink title={strings.signOut} onPress={onSignOut} />
        )}
      </View>
      {toggleError !== null && <ErrorMessage>{toggleError}</ErrorMessage>}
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
          data={load.workflows}
          keyExtractor={(w) => w.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
          renderItem={({ item, index }) => (
            <WorkflowCard
              workflow={item}
              index={index}
              saving={saving.has(item.id)}
              onToggle={(enabled) => void toggle(item, enabled)}
            />
          )}
          ListEmptyComponent={<EmptyState />}
        />
      )}
    </Screen>
  );
}

/**
 * Shown when the user has no workflow yet: colored shapes and a short explanation.
 *
 * @returns The empty state.
 */
function EmptyState() {
  return (
    <View style={styles.empty}>
      <View style={styles.shapes} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.shape, styles.shapeViolet]} />
        <View style={[styles.shape, styles.shapeYellow]} />
        <View style={[styles.shape, styles.shapeMint]} />
        <View style={[styles.shape, styles.shapeDashed]} />
      </View>
      <Text style={styles.emptyTitle}>{strings.workflowsEmptyTitle}</Text>
      <Text style={styles.emptyText}>{strings.workflowsEmptyText}</Text>
    </View>
  );
}

const SHAPE_HEIGHT = 120;

const styles = StyleSheet.create({
  screen: { paddingHorizontal: spacing.l, paddingBottom: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.xxxl,
    fontWeight: fontWeight.heavy,
    letterSpacing: -1,
  },
  center: { flex: 1, justifyContent: 'center', gap: spacing.m },
  list: { gap: spacing.m, paddingBottom: spacing.xl, flexGrow: 1 },
  empty: { gap: 10 },
  shapes: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m, marginBottom: 18 },
  shape: { width: '47%', flexGrow: 1, height: SHAPE_HEIGHT },
  shapeViolet: { borderRadius: radius.xl, backgroundColor: colors.violet },
  shapeYellow: { borderRadius: SHAPE_HEIGHT / 2, backgroundColor: colors.yellow },
  shapeMint: {
    borderTopLeftRadius: SHAPE_HEIGHT / 2,
    borderTopRightRadius: SHAPE_HEIGHT / 2,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    backgroundColor: colors.mint,
  },
  shapeDashed: {
    borderRadius: radius.xl,
    borderWidth: 3,
    borderStyle: 'dashed',
    borderColor: colors.text,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 26,
    fontWeight: fontWeight.heavy,
    lineHeight: 32,
    letterSpacing: -0.5,
    paddingHorizontal: spacing.s,
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: fontSize.m,
    lineHeight: 24,
    paddingHorizontal: spacing.s,
  },
});
