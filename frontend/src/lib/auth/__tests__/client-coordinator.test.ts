/**
 * Client Coordinator Unit Test Suite
 *
 * Verifies strict FIFO concurrency (15A–15F), dynamic scheduling,
 * single-flight drain loop, cancellation invariants, and universal
 * non-throwing diagnostic isolation (DIAG-1 through DIAG-HOSTILE).
 */

import { describe, it, expect, vi } from 'vitest';
import { ClientCoordinator } from '../client-coordinator';
import { CancellationError, isCancellationError } from '../../api/errors';
import { createDeferred, withTimeout } from './test-helpers';

describe('ClientCoordinator Strict Concurrency Suite', () => {
  it('15A: executes queued mutations serially in strict FIFO insertion order', async () => {
    const coordinator = new ClientCoordinator();
    const order: number[] = [];

    const m1 = coordinator.enqueueMutation('m1', async () => {
      order.push(1);
      return 'val_1';
    });
    const m2 = coordinator.enqueueMutation('m2', async () => {
      order.push(2);
      return 'val_2';
    });
    const m3 = coordinator.enqueueMutation('m3', async () => {
      order.push(3);
      return 'val_3';
    });

    const results = await Promise.all([m1, m2, m3]);
    expect(results).toEqual(['val_1', 'val_2', 'val_3']);
    expect(order).toEqual([1, 2, 3]);
  });

  it('15B: tracks queue length and active mutation counts accurately through execution', async () => {
    const coordinator = new ClientCoordinator();
    const gate = createDeferred<void>();

    const p1 = coordinator.enqueueMutation('p1', async () => {
      await gate.promise;
      return 1;
    });

    const p2 = coordinator.enqueueMutation('p2', async () => 2);

    expect(coordinator.getActiveMutationCount()).toBe(2);

    // Release gate
    gate.resolve();

    await Promise.all([p1, p2]);

    expect(coordinator.getQueueLength()).toBe(0);
    expect(coordinator.getActiveMutationCount()).toBe(0);
    expect(coordinator.hasActiveMutation()).toBe(false);
  });

  it('15C: enforces strict single-flight execution (never concurrent physical execution)', async () => {
    const coordinator = new ClientCoordinator();
    let inFlightCount = 0;
    let maxConcurrent = 0;

    const createWorker = (delayMs: number) => {
      return coordinator.enqueueMutation('work', async () => {
        inFlightCount++;
        maxConcurrent = Math.max(maxConcurrent, inFlightCount);
        await new Promise((r) => setTimeout(r, delayMs));
        inFlightCount--;
        return true;
      });
    };

    await Promise.all([createWorker(15), createWorker(10), createWorker(5)]);

    expect(maxConcurrent).toBe(1);
    expect(inFlightCount).toBe(0);
  });

  it('15D: isolates failed mutation so subsequent queued mutations continue execution', async () => {
    const coordinator = new ClientCoordinator();
    const executionJournal: string[] = [];

    const m1 = coordinator.enqueueMutation('m1', async () => {
      executionJournal.push('m1_run');
      throw new Error('m1 failed');
    });

    const m2 = coordinator.enqueueMutation('m2', async () => {
      executionJournal.push('m2_run');
      return 'm2_success';
    });

    m1.catch(() => {});

    await expect(m1).rejects.toThrow('m1 failed');
    const result2 = await m2;

    expect(result2).toBe('m2_success');
    expect(executionJournal).toEqual(['m1_run', 'm2_run']);
    expect(coordinator.hasActiveMutation()).toBe(false);
    expect(coordinator.getActiveMutationCount()).toBe(0);
  });

  it('15E: cancels in-flight and queued mutations with CancellationError', async () => {
    const coordinator = new ClientCoordinator();
    const gate = createDeferred<void>();
    const started = createDeferred<void>();

    const p1 = coordinator.enqueueMutation('p1', async () => {
      started.resolve();
      await gate.promise;
      return 'p1_done';
    });

    const p2 = coordinator.enqueueMutation('p2', async () => 'p2_done');

    p1.catch(() => {});
    p2.catch(() => {});

    await started.promise;

    // In-flight cancellation
    coordinator.cancel();

    await expect(p1).rejects.toThrow(CancellationError);
    await expect(p2).rejects.toThrow(CancellationError);

    gate.resolve();

    expect(coordinator.isCancelled).toBe(true);
    expect(coordinator.getQueueLength()).toBe(0);
  });

  it('15F: rejects mutations enqueued after cancellation immediately without execution', async () => {
    const coordinator = new ClientCoordinator();
    coordinator.cancel();

    let executed = false;
    const promise = coordinator.enqueueMutation('post_cancel', async () => {
      executed = true;
      return 'should_not_run';
    });

    promise.catch(() => {});

    await expect(promise).rejects.toThrow(CancellationError);
    expect(executed).toBe(false);
    expect(coordinator.getQueueLength()).toBe(0);
  });
});

describe('ClientCoordinator Diagnostic Hook Failure Isolation Suite', () => {
  it('DIAG-1: isolates throwing onMutationEnqueued callback so accepted mutation executes and fulfills normally', async () => {
    let executionCount = 0;
    const coordinator = new ClientCoordinator({
      __testHooks: {
        onMutationEnqueued: () => {
          throw new Error('Hostile enqueue hook failure!');
        },
      },
    });

    const callerPromise = coordinator.enqueueMutation('login', async () => {
      executionCount++;
      return 'payload_1';
    });

    const result = await callerPromise;
    expect(result).toBe('payload_1');
    expect(executionCount).toBe(1);
    expect(coordinator.getQueueLength()).toBe(0);
    expect(coordinator.getActiveMutationCount()).toBe(0);
  });

  it('DIAG-2: isolates throwing onHookSynchronized callback so hook configuration remains active', async () => {
    const coordinator = new ClientCoordinator({
      __testHooks: {
        onHookSynchronized: () => {
          throw new Error('Hostile hook sync failure!');
        },
      },
    });

    expect(() => {
      coordinator.setHookConfig({ id: 'hook-test-diag2' });
    }).not.toThrow();

    let executedHookId = '';
    const result = await coordinator.enqueueMutation('action', async () => {
      executedHookId = coordinator.getCurrentHookConfig()?.id ?? '';
      return 'ok';
    });

    expect(result).toBe('ok');
    expect(executedHookId).toBe('hook-test-diag2');
  });

  it('DIAG-3: isolates throwing onLateResultProcessed callback with deterministic lifecycle event ordering', async () => {
    const physicalStarted = createDeferred<void>();
    const gate = createDeferred<void>();
    const physicalCompleted = createDeferred<void>();
    const lateResultProcessedSignal = createDeferred<void>();
    const drainFinalizedSignal = createDeferred<void>();

    const eventLog: string[] = [];
    let capturedMutationId = '';
    let capturedEpoch = 0;

    const coordinator = new ClientCoordinator({
      __testHooks: {
        onMutationEnqueued: (diag) => {
          capturedMutationId = diag.mutationId;
          eventLog.push(`enqueued:${diag.mutationId}`);
        },
        onCancelTeardown: () => {
          eventLog.push('coordinator_cancel_teardown');
        },
        onLateResultProcessed: (diag) => {
          eventLog.push(`late_result_processed:${diag.mutationId}:${diag.outcome}:${diag.reason}`);
          lateResultProcessedSignal.resolve();
          throw new Error('Hostile late-result diagnostic failure!');
        },
        onDrainFinalized: (diag) => {
          capturedEpoch = diag.drainEpoch;
          eventLog.push(`drain_finalized:epoch_${diag.drainEpoch}:remaining_${diag.remainingQueueLength}`);
          drainFinalizedSignal.resolve();
        },
      },
    });

    const callerPromise = coordinator.enqueueMutation('login', async () => {
      eventLog.push('physical_operation_started');
      physicalStarted.resolve();

      await gate.promise;

      eventLog.push('physical_operation_completed');
      physicalCompleted.resolve();
      return 'late_payload_data';
    });

    let observedRejection: unknown = null;
    callerPromise.catch((err) => {
      observedRejection = err;
    });

    await withTimeout(physicalStarted.promise, 1000, 'physicalStarted timeout');
    eventLog.push('caller_observed_physical_start');

    expect(coordinator.hasActiveMutation()).toBe(true);
    expect(coordinator.getIsDrainingMutations()).toBe(true);

    eventLog.push('invoking_coordinator_cancel');
    coordinator.cancel();
    eventLog.push('coordinator_cancel_returned');

    await expect(callerPromise).rejects.toThrow(CancellationError);
    expect(isCancellationError(observedRejection)).toBe(true);
    eventLog.push('caller_promise_rejection_confirmed');

    eventLog.push('releasing_physical_gate');
    gate.resolve();

    await withTimeout(physicalCompleted.promise, 1000, 'physicalCompleted timeout');
    eventLog.push('caller_observed_physical_completion');

    await withTimeout(lateResultProcessedSignal.promise, 1000, 'lateResultProcessed timeout');
    eventLog.push('caller_observed_late_result_processing');

    await withTimeout(drainFinalizedSignal.promise, 1000, 'drainFinalized timeout');
    eventLog.push('caller_observed_drain_finalization');

    expect(coordinator.getIsDrainingMutations()).toBe(false);
    expect(coordinator.hasActiveMutation()).toBe(false);
    expect(coordinator.getQueueLength()).toBe(0);
    expect(coordinator.getActiveMutationCount()).toBe(0);
    expect(coordinator.isCancelled).toBe(true);

    expect(eventLog).toEqual([
      `enqueued:${capturedMutationId}`,
      'physical_operation_started',
      'caller_observed_physical_start',
      'invoking_coordinator_cancel',
      'coordinator_cancel_teardown',
      'coordinator_cancel_returned',
      'caller_promise_rejection_confirmed',
      'releasing_physical_gate',
      'physical_operation_completed',
      `late_result_processed:${capturedMutationId}:fulfilled:coordinator_cancelled`,
      `drain_finalized:epoch_${capturedEpoch}:remaining_0`,
      'caller_observed_physical_completion',
      'caller_observed_late_result_processing',
      'caller_observed_drain_finalization',
    ]);
  });

  it('DIAG-4: isolates throwing onDrainFinalized callback so isDrainingMutations resets to false', async () => {
    const coordinator = new ClientCoordinator({
      __testHooks: {
        onDrainFinalized: () => {
          throw new Error('Hostile drain finalized failure!');
        },
      },
    });

    const callerPromise = coordinator.enqueueMutation('login', async () => 'done');
    const result = await callerPromise;
    expect(result).toBe('done');

    expect(coordinator.getIsDrainingMutations()).toBe(false);
    expect(coordinator.getActiveMutationCount()).toBe(0);
  });

  it('DIAG-5: isolates throwing onCancelTeardown callback so cancellation remains terminal and all callers reject', async () => {
    const coordinator = new ClientCoordinator({
      __testHooks: {
        onCancelTeardown: () => {
          throw new Error('Hostile cancel teardown failure!');
        },
      },
    });

    const p1 = coordinator.enqueueMutation('m1', async () => 'm1');
    const p2 = coordinator.enqueueMutation('m2', async () => 'm2');
    p1.catch(() => {});
    p2.catch(() => {});

    expect(() => {
      coordinator.cancel();
    }).not.toThrow();

    await expect(p1).rejects.toThrow(CancellationError);
    await expect(p2).rejects.toThrow(CancellationError);

    expect(coordinator.isCancelled).toBe(true);
    expect(coordinator.getQueueLength()).toBe(0);
  });

  it('DIAG-HOSTILE: maintains full operational success when both diagnostic callback AND console.warn throw simultaneously', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {
      throw new Error('Hostile logger crashed!');
    });

    let executionCount = 0;
    const coordinator = new ClientCoordinator({
      __testHooks: {
        onMutationEnqueued: () => {
          throw new Error('Diagnostic hook failure!');
        },
        onDrainFinalized: () => {
          throw new Error('Diagnostic drain failure!');
        },
      },
    });

    try {
      const callerPromise = coordinator.enqueueMutation('login', async () => {
        executionCount++;
        return 'hostile_proof_success';
      });

      const result = await callerPromise;
      expect(result).toBe('hostile_proof_success');
      expect(executionCount).toBe(1);

      expect(coordinator.hasActiveMutation()).toBe(false);
      expect(coordinator.getQueueLength()).toBe(0);
      expect(coordinator.getActiveMutationCount()).toBe(0);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
