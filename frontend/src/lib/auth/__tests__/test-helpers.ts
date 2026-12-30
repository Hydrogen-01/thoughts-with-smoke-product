/**
 * Test Utilities and Primitives
 *
 * Exclusively for test execution.
 * NEVER imported by production modules.
 */

import { MockAuthClient } from '../mock-auth-client';
import type { StorageDriver } from '../../api/storage/storage-driver.interface';

export type ResolveArgs<T> = [T] extends [void]
  ? [value?: void | PromiseLike<void>]
  : [value: T | PromiseLike<T>];

export interface Deferred<T = void> {
  promise: Promise<T>;
  resolve: (...args: ResolveArgs<T>) => void;
  reject: (reason?: unknown) => void;
  readonly isSettled: boolean;
}

export function createDeferred<T = void>(): Deferred<T> {
  let resolve!: (...args: ResolveArgs<T>) => void;
  let reject!: (reason?: unknown) => void;
  let settled = false;

  const promise = new Promise<T>((res, rej) => {
    resolve = (...args: ResolveArgs<T>) => {
      if (!settled) {
        settled = true;
        res(args[0] as T);
      }
    };
    reject = (reason?: unknown) => {
      if (!settled) {
        settled = true;
        rej(reason);
      }
    };
  });

  return {
    promise,
    resolve,
    reject,
    get isSettled() {
      return settled;
    },
  };
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  errorMessage = `Operation timed out after ${timeoutMs}ms`
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, rej) => {
    timer = setTimeout(() => rej(new Error(errorMessage)), timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

export class ProviderCleanupTracker {
  private unmounted = false;
  private cancelledCount = 0;

  public markUnmounted(): void {
    this.unmounted = true;
  }

  public recordCancellation(): void {
    this.cancelledCount++;
  }

  public isCleanedUp(): boolean {
    return this.unmounted;
  }

  public getCancelledCount(): number {
    return this.cancelledCount;
  }
}

export function createTrackedMockAuthClient(options?: {
  driver?: StorageDriver;
  defaultUserId?: string;
  requireEmailConfirmation?: boolean;
}) {
  return new MockAuthClient(options);
}
