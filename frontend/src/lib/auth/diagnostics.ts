/**
 * Production Diagnostic Observability Module
 *
 * Provides non-throwing, leak-safe dispatch for test and runtime observability hooks.
 * This module has ZERO dependencies on other project modules or test directories,
 * maintaining a strictly acyclic dependency graph.
 */

// ---------------------------------------------------------------------------
// 1. Diagnostic Hook Identifiers & Data Contracts
// ---------------------------------------------------------------------------

export type ApprovedDiagnosticHookName =
  | 'onCoordinatorCommitted'
  | 'onMutationEnqueued'
  | 'onHookSynchronized'
  | 'onLateResultProcessed'
  | 'onDrainFinalized'
  | 'onCancelTeardown';

export interface MutationEnqueuedDiagnostic {
  coordinatorId: string;
  mutationId: string;
  mutationType: string;
  queueLength: number;
  activeMutationCount: number;
}

export interface HookSyncDiagnostic {
  coordinatorId: string;
  hookId: string;
  syncTimestamp: number;
}

export interface LateResultDiagnostic {
  coordinatorId: string;
  drainEpoch: number;
  mutationId: string;
  mutationType: string;
  outcome: 'fulfilled' | 'rejected';
  reason: 'coordinator_cancelled' | 'epoch_superseded';
  timestamp: number;
}

export interface DrainFinalizedDiagnostic {
  coordinatorId: string;
  drainEpoch: number;
  remainingQueueLength: number;
  timestamp: number;
}

export interface CoordinatorTestHooks {
  onMutationEnqueued?: (diagnostic: MutationEnqueuedDiagnostic) => void;
  onHookSynchronized?: (diagnostic: HookSyncDiagnostic) => void;
  onLateResultProcessed?: (diagnostic: LateResultDiagnostic) => void;
  onDrainFinalized?: (diagnostic: DrainFinalizedDiagnostic) => void;
  onCancelTeardown?: () => void;
}

export interface AuthProviderTestHooks extends CoordinatorTestHooks {
  onCoordinatorCommitted?: (coordinator: unknown, hookId: string) => void;
}

// ---------------------------------------------------------------------------
// 2. Safe Reporting & Dispatch Utilities
// ---------------------------------------------------------------------------

/**
 * Completely non-throwing, leak-safe diagnostic warning reporter.
 *
 * Guarantees:
 * 1. NEVER throws under any circumstance (handles missing, replaced, or throwing console).
 * 2. NEVER exposes raw error objects, stack traces, credentials, or arbitrary properties.
 * 3. Emits strictly a static, safe warning string containing only the approved hook name.
 * 4. Operates strictly on test-observability diagnostics; never swallows business errors.
 */
export function reportDiagnosticFailureSafely(diagnosticHookName: string): void {
  try {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(`[Diagnostic Warning] Test hook '${diagnosticHookName}' threw an exception; proceeding normally.`);
    }
  } catch {
    // Completely defensive: if console.warn throws (e.g. hostile test runner or frozen console),
    // the exception is silently absorbed to ensure the calling lifecycle proceeds unaffected.
  }
}

/**
 * Universal safe-dispatch wrapper for all test and runtime diagnostic callbacks.
 *
 * Guarantees:
 * 1. If callback is omitted or undefined, returns immediately without overhead.
 * 2. Invokes callback with provided arguments.
 * 3. If callback throws, traps the exception immediately and delegates to reportDiagnosticFailureSafely.
 * 4. Caller execution flow is 100% immune to diagnostic callback failure.
 */
export function safeInvokeDiagnostic<TArgs extends unknown[]>(
  hookName: ApprovedDiagnosticHookName,
  callback: ((...args: TArgs) => void) | undefined,
  ...args: TArgs
): void {
  if (typeof callback !== 'function') {
    return;
  }
  try {
    callback(...args);
  } catch {
    reportDiagnosticFailureSafely(hookName);
  }
}
