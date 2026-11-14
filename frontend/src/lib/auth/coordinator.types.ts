/**
 * Coordinator Types & Interfaces
 */

import type { CoordinatorTestHooks, AuthProviderTestHooks } from './diagnostics';

export type { CoordinatorTestHooks, AuthProviderTestHooks };

export interface HookConfig {
  id: string;
  [key: string]: unknown;
}

export interface QueuedMutationRecord<T = unknown> {
  id: string;
  type: string;
  fn: () => Promise<T>;
  settleResolve: (value: T) => void;
  settleReject: (error: unknown) => void;
  promise: Promise<T>;
  epoch: number;
  enqueuedAt: number;
  startedAt?: number;
}

export interface CoordinatorOptions {
  id?: string;
  defaultHookConfig?: HookConfig;
  __testHooks?: CoordinatorTestHooks;
}
