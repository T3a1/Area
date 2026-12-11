import { SchedulerRegistry } from '@nestjs/schedule';
import type { Hook } from '../database/entities/index.js';
import type { HookClaimer } from './hook-claimer.js';
import type { HookHandler } from './hook-handler.js';
import type { HookSchedulerConfig } from './hook-scheduler.config.js';
import { HookScheduler } from './hook-scheduler.service.js';

const CONFIG: HookSchedulerConfig = {
  pollIntervalMs: 1000,
  leaseMs: 5000,
  batchSize: 4,
};

function hook(id: string): Hook {
  return { id, workflowId: `wf-${id}` } as Hook;
}

describe('HookScheduler', () => {
  let ensureHooks: ReturnType<typeof vi.fn>;
  let claimDue: ReturnType<typeof vi.fn>;
  let release: ReturnType<typeof vi.fn>;
  let poll: ReturnType<typeof vi.fn>;
  let registry: SchedulerRegistry;
  let scheduler: HookScheduler;

  beforeEach(() => {
    ensureHooks = vi.fn().mockResolvedValue(undefined);
    claimDue = vi.fn().mockResolvedValue([]);
    release = vi.fn().mockResolvedValue(undefined);
    poll = vi.fn().mockResolvedValue(undefined);
    registry = new SchedulerRegistry();
    scheduler = new HookScheduler(
      { ensureHooks, claimDue, release } as unknown as HookClaimer,
      registry,
      { poll } as HookHandler,
      CONFIG,
    );
  });

  afterEach(() => {
    scheduler.onApplicationShutdown();
  });

  it('creates missing hooks, then claims with the configured batch and lease', async () => {
    await scheduler.tick();

    expect(ensureHooks).toHaveBeenCalledOnce();
    expect(claimDue).toHaveBeenCalledWith(4, 5000);
    expect(ensureHooks.mock.invocationCallOrder[0]).toBeLessThan(
      claimDue.mock.invocationCallOrder[0],
    );
  });

  it('polls every claimed hook, then releases it for the next interval', async () => {
    claimDue.mockResolvedValue([hook('a'), hook('b')]);

    await expect(scheduler.tick()).resolves.toBe(2);

    expect(poll.mock.calls.map(([h]) => (h as Hook).id)).toEqual(['a', 'b']);
    expect(release).toHaveBeenCalledWith('a', 1000, null);
    expect(release).toHaveBeenCalledWith('b', 1000, null);
  });

  it('releases a hook whose poll failed, with the error', async () => {
    claimDue.mockResolvedValue([hook('a'), hook('b')]);
    poll.mockImplementation((h: Hook) =>
      h.id === 'a'
        ? Promise.reject(new Error('rate limited'))
        : Promise.resolve(),
    );

    await scheduler.tick();

    expect(release).toHaveBeenCalledWith('a', 1000, 'rate limited');
    expect(release).toHaveBeenCalledWith('b', 1000, null);
  });

  it('skips a tick while the previous one is still running', async () => {
    let finishPoll!: () => void;
    claimDue.mockResolvedValue([hook('a')]);
    poll.mockReturnValue(
      new Promise<void>((resolve) => {
        finishPoll = resolve;
      }),
    );

    const first = scheduler.tick();
    await vi.waitFor(() => expect(poll).toHaveBeenCalled());
    await expect(scheduler.tick()).resolves.toBe(0);
    finishPoll();
    await expect(first).resolves.toBe(1);

    expect(claimDue).toHaveBeenCalledTimes(1);
    // The next tick runs again once the first one is over.
    claimDue.mockResolvedValue([]);
    await scheduler.tick();
    expect(claimDue).toHaveBeenCalledTimes(2);
  });

  it('survives a failed claim', async () => {
    claimDue.mockRejectedValue(new Error('database down'));

    await expect(scheduler.tick()).resolves.toBe(0);
    await expect(scheduler.tick()).resolves.toBe(0);
    expect(claimDue).toHaveBeenCalledTimes(2);
  });

  it('runs on the configured interval and stops on shutdown', () => {
    vi.useFakeTimers();
    try {
      scheduler.onApplicationBootstrap();
      expect(registry.doesExist('interval', 'hook-scheduler')).toBe(true);

      // A tick starts with `ensureHooks`, called synchronously.
      vi.advanceTimersByTime(999);
      expect(ensureHooks).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(ensureHooks).toHaveBeenCalledTimes(1);

      scheduler.onApplicationShutdown();
      expect(registry.doesExist('interval', 'hook-scheduler')).toBe(false);
      vi.advanceTimersByTime(5000);
      expect(ensureHooks).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
