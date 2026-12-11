import { hookSchedulerConfig } from './hook-scheduler.config.js';

describe('hookSchedulerConfig', () => {
  it('uses the defaults when nothing is set', () => {
    expect(hookSchedulerConfig({})).toEqual({
      pollIntervalMs: 10_000,
      leaseMs: 60_000,
      batchSize: 10,
    });
  });

  it('reads the environment', () => {
    expect(
      hookSchedulerConfig({
        HOOK_POLL_INTERVAL_MS: '2500',
        HOOK_LEASE_MS: '30000',
        HOOK_BATCH_SIZE: '3',
      }),
    ).toEqual({ pollIntervalMs: 2500, leaseMs: 30_000, batchSize: 3 });
  });

  it('treats an empty value as unset', () => {
    expect(hookSchedulerConfig({ HOOK_BATCH_SIZE: ' ' }).batchSize).toBe(10);
  });

  it.each(['0', '-5', '1.5', 'abc', '1e400'])(
    'rejects HOOK_POLL_INTERVAL_MS=%s',
    (value) => {
      expect(() =>
        hookSchedulerConfig({ HOOK_POLL_INTERVAL_MS: value }),
      ).toThrow(/HOOK_POLL_INTERVAL_MS must be a positive integer/);
    },
  );
});
