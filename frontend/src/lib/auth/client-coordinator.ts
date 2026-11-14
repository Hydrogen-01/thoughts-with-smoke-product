/**
 * Client Coordinator
 *
 * Implements strict FIFO concurrency, single-flight reconciliation,
 * cancellation semantics, and non-throwing diagnostic observability boundaries.
 */

import { CancellationError } from '../api/errors';
import { safeInvokeDiagnostic } from './diagnostics';
import type { CoordinatorOptions, HookConfig, QueuedMutationRecord } from './coordinator.types';

let coordinatorGlobalSeq = 0;

export class ClientCoordinator {
  private readonly id: string;
  private readonly options: CoordinatorOptions;
  private mutationSeq = 0;

  public isCancelled = false;
  private mutationDrainEpoch = 0;
  private mutationQueue: QueuedMutationRecord<any>[] = [];
  private activeMutationRecord: QueuedMutationRecord<any> | null = null;
  private activeMutationCount = 0;
  private isDrainingMutations = false;
  private currentHookConfig: HookConfig | null = null;

  constructor(options: CoordinatorOptions = {}) {
    this.options = options;
    this.id = options.id ?? `coord_${++coordinatorGlobalSeq}`;
    if (options.defaultHookConfig) {
      this.currentHookConfig = options.defaultHookConfig;
    }
  }

  public getId(): string {
    return this.id;
  }

  public getDrainEpoch(): number {
    return this.mutationDrainEpoch;
  }

  public getIsDrainingMutations(): boolean {
    return this.isDrainingMutations;
  }

  public hasActiveMutation(): boolean {
    return this.activeMutationRecord !== null;
  }

  public getQueueLength(): number {
    return this.mutationQueue.length;
  }

  public getActiveMutationCount(): number {
    return this.activeMutationCount;
  }

  public getCurrentHookConfig(): HookConfig | null {
    return this.currentHookConfig;
  }

  public setHookConfig(hookConfig: HookConfig): void {
    this.currentHookConfig = hookConfig;
    safeInvokeDiagnostic(
      'onHookSynchronized',
      this.options.__testHooks?.onHookSynchronized,
      {
        coordinatorId: this.id,
        hookId: hookConfig.id,
        syncTimestamp: Date.now(),
      }
    );
  }

  public enqueueMutation<T>(type: string, fn: () => Promise<T>): Promise<T> {
    if (this.isCancelled) {
      return Promise.reject(new CancellationError('Coordinator was cancelled'));
    }

    const mutationId = `mut_${++this.mutationSeq}`;
    let settleResolve!: (value: T) => void;
    let settleReject!: (error: unknown) => void;

    let settled = false;
    const promise = new Promise<T>((resolve, reject) => {
      settleResolve = (val: T) => {
        if (!settled) {
          settled = true;
          resolve(val);
        }
      };
      settleReject = (err: unknown) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      };
    });

    const record: QueuedMutationRecord<T> = {
      id: mutationId,
      type,
      fn,
      settleResolve,
      settleReject,
      promise,
      epoch: this.mutationDrainEpoch,
      enqueuedAt: Date.now(),
    };

    this.mutationQueue.push(record as QueuedMutationRecord<unknown>);
    this.activeMutationCount++;

    safeInvokeDiagnostic(
      'onMutationEnqueued',
      this.options.__testHooks?.onMutationEnqueued,
      {
        coordinatorId: this.id,
        mutationId: record.id,
        mutationType: type,
        queueLength: this.mutationQueue.length,
        activeMutationCount: this.activeMutationCount,
      }
    );

    this.scheduleDrain();

    return promise;
  }

  public cancel(): void {
    if (this.isCancelled) {
      return;
    }
    this.isCancelled = true;
    this.mutationDrainEpoch++;

    const cancellationError = new CancellationError('Coordinator was cancelled');

    if (this.activeMutationRecord) {
      this.activeMutationRecord.settleReject(cancellationError);
    }

    const queued = [...this.mutationQueue];
    this.mutationQueue = [];
    this.activeMutationCount = 0;

    for (const item of queued) {
      item.settleReject(cancellationError);
    }

    safeInvokeDiagnostic(
      'onCancelTeardown',
      this.options.__testHooks?.onCancelTeardown
    );
  }

  private scheduleDrain(): void {
    if (this.isDrainingMutations || this.mutationQueue.length === 0) {
      return;
    }
    queueMicrotask(() => {
      void this.drainMutationQueue();
    });
  }

  private async drainMutationQueue(): Promise<void> {
    if (this.isDrainingMutations) {
      return;
    }
    this.isDrainingMutations = true;

    try {
      while (this.mutationQueue.length > 0) {
        if (this.isCancelled) {
          break;
        }

        const item = this.mutationQueue.shift()!;
        this.activeMutationRecord = item;
        const currentEpoch = this.mutationDrainEpoch;

        try {
          item.startedAt = Date.now();
          const result = await item.fn();

          if (this.isCancelled || this.mutationDrainEpoch !== currentEpoch) {
            safeInvokeDiagnostic(
              'onLateResultProcessed',
              this.options.__testHooks?.onLateResultProcessed,
              {
                coordinatorId: this.id,
                drainEpoch: currentEpoch,
                mutationId: item.id,
                mutationType: item.type,
                outcome: 'fulfilled',
                reason: this.isCancelled ? 'coordinator_cancelled' : 'epoch_superseded',
                timestamp: Date.now(),
              }
            );
            continue;
          }

          item.settleResolve(result);
        } catch (err) {
          if (this.isCancelled || this.mutationDrainEpoch !== currentEpoch) {
            safeInvokeDiagnostic(
              'onLateResultProcessed',
              this.options.__testHooks?.onLateResultProcessed,
              {
                coordinatorId: this.id,
                drainEpoch: currentEpoch,
                mutationId: item.id,
                mutationType: item.type,
                outcome: 'rejected',
                reason: this.isCancelled ? 'coordinator_cancelled' : 'epoch_superseded',
                timestamp: Date.now(),
              }
            );
            continue;
          }

          item.settleReject(err);
        } finally {
          this.activeMutationRecord = null;
          this.activeMutationCount = Math.max(0, this.activeMutationCount - 1);
        }
      }
    } finally {
      this.isDrainingMutations = false;

      safeInvokeDiagnostic(
        'onDrainFinalized',
        this.options.__testHooks?.onDrainFinalized,
        {
          coordinatorId: this.id,
          drainEpoch: this.mutationDrainEpoch,
          remainingQueueLength: this.mutationQueue.length,
          timestamp: Date.now(),
        }
      );
    }
  }
}
