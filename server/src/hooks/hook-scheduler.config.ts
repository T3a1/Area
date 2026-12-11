/** Settings of the hook scheduler (M12), read from the environment. */
export interface HookSchedulerConfig {
  /** Time between two ticks, and between two polls of the same hook. */
  pollIntervalMs: number;
  /** How long a claimed hook stays reserved for the instance polling it. */
  leaseMs: number;
  /** Most hooks claimed by one instance in one tick. */
  batchSize: number;
}

export const HOOK_SCHEDULER_CONFIG = Symbol('HOOK_SCHEDULER_CONFIG');

const DEFAULTS: HookSchedulerConfig = {
  pollIntervalMs: 10_000,
  leaseMs: 60_000,
  batchSize: 10,
};

function positiveInteger(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer, got "${raw}"`);
  }
  return value;
}

/**
 * Reads `HOOK_POLL_INTERVAL_MS`, `HOOK_LEASE_MS` and `HOOK_BATCH_SIZE`.
 * Unset values take the defaults; invalid ones stop the server at start-up.
 */
export function hookSchedulerConfig(
  env: NodeJS.ProcessEnv = process.env,
): HookSchedulerConfig {
  return {
    pollIntervalMs: positiveInteger(
      env,
      'HOOK_POLL_INTERVAL_MS',
      DEFAULTS.pollIntervalMs,
    ),
    leaseMs: positiveInteger(env, 'HOOK_LEASE_MS', DEFAULTS.leaseMs),
    batchSize: positiveInteger(env, 'HOOK_BATCH_SIZE', DEFAULTS.batchSize),
  };
}
